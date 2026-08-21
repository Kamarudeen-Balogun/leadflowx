/**
 * SEC-A04 / SEC-A07 — re-encrypt stored credentials from legacy AES-256-CBC to
 * the authenticated v2 (HKDF + AES-256-GCM) format.
 *
 * Idempotent and safe to re-run: rows already in the `v2:` format are skipped,
 * rows that fail to decrypt are LEFT UNTOUCHED (never clobbered), and every
 * write is anti-clobber (only rewrites the row if its value is still the exact
 * legacy string we read — a concurrent OAuth refresh that already wrote v2 is
 * treated as "raced" and skipped).
 *
 * ORDER MATTERS: run this only AFTER the code that WRITES v2 is live in prod
 * (Deploy 2). Running earlier lets a token refresh mint a fresh *legacy* row the
 * cursor already walked past. Post-cutover, any row skipped as "raced" is
 * already v2 on the next scan, so re-running converges to zero legacy rows.
 *
 * The module throws at import if ENCRYPTION_KEY is unset (canonical scripts load
 * no dotenv), so export the PROD secrets in your shell first:
 *   Bash:       ENCRYPTION_KEY=… DATABASE_URL=… npx tsx scripts/reencrypt-credentials-v2.ts [--apply]
 *   PowerShell: $env:ENCRYPTION_KEY='…'; $env:DATABASE_URL='…'; npx tsx scripts/reencrypt-credentials-v2.ts [--apply]
 *
 * Dry-run by default (reads only, writes nothing, prints per-column counts).
 * Take a Supabase PITR snapshot BEFORE the first --apply.
 */
import crypto from "crypto";
import { prisma } from "../src/lib/prisma";
import { decrypt, encryptV2 } from "../src/lib/encryption";

type Mode = "standard" | "mixedPlaintext";

interface ColumnSpec {
  model: string; // Prisma delegate name
  table: string; // human label (@@map name)
  field: string; // encrypted column
  mode: Mode; // mixedPlaintext: a decrypt failure means the value is plaintext, so encrypt it
  where?: Record<string, unknown>; // extra row filter (e.g. appSettings key)
}

// DB name shown for the operator; `model`/`field` are the Prisma names used at runtime.
const COLUMNS: ColumnSpec[] = [
  { model: "emailAccount", table: "email_accounts", field: "smtpPass", mode: "standard" },
  { model: "emailAccount", table: "email_accounts", field: "imapPass", mode: "standard" },
  { model: "emailAccount", table: "email_accounts", field: "oauthToken", mode: "standard" },
  { model: "emailAccount", table: "email_accounts", field: "oauthRefreshToken", mode: "standard" },
  { model: "calendarAccount", table: "calendar_accounts", field: "oauthToken", mode: "standard" },
  { model: "calendarAccount", table: "calendar_accounts", field: "oauthRefreshToken", mode: "standard" },
  { model: "socialAccount", table: "social_accounts", field: "accessToken", mode: "standard" },
  { model: "socialAccount", table: "social_accounts", field: "refreshToken", mode: "standard" },
  { model: "aiProvider", table: "ai_providers", field: "apiKey", mode: "standard" }, // never touch keyLast4 (plaintext by design)
  { model: "webhookEndpoint", table: "webhook_endpoints", field: "secret", mode: "mixedPlaintext" },
  // STRICT: slackWebhookUrl only. Other app_settings keys (webhookSecret,
  // telegramBotToken) are plaintext-by-design and looked up by value —
  // re-encrypting them would break those lookups.
  { model: "appSettings", table: "app_settings", field: "value", mode: "standard", where: { key: "slackWebhookUrl" } },
];

const BATCH = 500;

interface Stats {
  scanned: number;
  alreadyV2: number;
  converted: number; // rows (that would be) written to v2 — includes plaintext-origin ones
  raced: number; // value changed under us (already v2 by a concurrent write)
  plaintext: number; // sub-count of converted: was plaintext, now encrypted (mixedPlaintext only)
  empty: number; // null/empty — nothing to encrypt
  failed: number; // decrypt failed on a standard column — left untouched
}
const zero = (): Stats => ({ scanned: 0, alreadyV2: 0, converted: 0, raced: 0, plaintext: 0, empty: 0, failed: 0 });

const delegateFor = (model: string) => (prisma as unknown as Record<string, any>)[model];

// Cursor-paginate by `id asc`. Cuid ids are TEXT (no numeric ranges); a cursor
// guarantees termination even for rows we permanently skip, unlike a
// shrinking-`where` loop which would spin forever on skipped rows.
async function* iterateRows(spec: ColumnSpec): AsyncGenerator<{ id: string; value: unknown }> {
  const delegate = delegateFor(spec.model);
  let cursor: string | null = null;
  for (;;) {
    const where: Record<string, unknown> = { ...(spec.where ?? {}) };
    if (cursor) where.id = { gt: cursor };
    const rows: any[] = await delegate.findMany({
      where,
      select: { id: true, [spec.field]: true },
      orderBy: { id: "asc" },
      take: BATCH,
    });
    if (rows.length === 0) break;
    for (const r of rows) yield { id: r.id, value: r[spec.field] };
    cursor = rows[rows.length - 1].id;
    if (rows.length < BATCH) break;
  }
}

async function migrateColumn(spec: ColumnSpec, apply: boolean): Promise<Stats> {
  const s = zero();
  const delegate = delegateFor(spec.model);

  for await (const row of iterateRows(spec)) {
    s.scanned++;
    const val = row.value;

    if (val == null || val === "" || typeof val !== "string") {
      s.empty++;
      continue;
    }
    if (val.startsWith("v2:")) {
      s.alreadyV2++;
      continue;
    }

    let pt: string;
    try {
      pt = decrypt(val);
    } catch (e) {
      if (spec.mode === "mixedPlaintext") {
        pt = val; // stored plaintext historically — encrypt it now
        s.plaintext++;
      } else {
        s.failed++;
        console.warn(
          `  [skip] ${spec.table}.${spec.field} id=${row.id}: decrypt failed (${(e as Error).message}) — left untouched`,
        );
        continue;
      }
    }

    const newVal = encryptV2(pt);

    if (!apply) {
      s.converted++; // would convert
      continue;
    }

    // Anti-clobber: only rewrite if the value is still the exact legacy string
    // we read. count===0 ⇒ a concurrent refresh already changed it ⇒ skip.
    const res = await delegate.updateMany({
      where: { id: row.id, [spec.field]: val },
      data: { [spec.field]: newVal },
    });
    if (res.count === 0) s.raced++;
    else s.converted++;
  }

  return s;
}

// Read-only checks that fail BEFORE any write when the key looks wrong.
async function preflight(): Promise<void> {
  const key = process.env.ENCRYPTION_KEY as string;

  // 1. Self-test: the running code can round-trip its own v2 output.
  const probe = "reencrypt-preflight-probe";
  if (decrypt(encryptV2(probe)) !== probe) {
    throw new Error("self-test failed: decrypt(encryptV2(probe)) !== probe — encryption module is broken");
  }

  // 2. Non-secret key fingerprint for the operator to compare against prod.
  const fp = crypto.createHash("sha256").update(key, "utf8").digest("hex").slice(0, 8);
  console.log(`[reencrypt] key fingerprint sha256[:8] = ${fp}`);

  // 3. DB target (host + db name only — never the credentials).
  try {
    const u = new URL(process.env.DATABASE_URL || "");
    console.log(`[reencrypt] DB target: ${u.host}${u.pathname}`);
  } catch {
    console.log("[reencrypt] DB target: <unparseable DATABASE_URL>");
  }

  // 4. Sample legacy-decrypt success on standard columns. A low rate almost
  //    always means the WRONG key — abort before mutating anything.
  let sampled = 0;
  let ok = 0;
  for (const spec of COLUMNS) {
    if (spec.mode !== "standard") continue; // plaintext failures are expected on mixed columns
    const rows: any[] = await delegateFor(spec.model).findMany({
      where: { ...(spec.where ?? {}) },
      select: { id: true, [spec.field]: true },
      orderBy: { id: "asc" },
      take: 50,
    });
    for (const r of rows) {
      const v = r[spec.field];
      if (v == null || v === "" || typeof v !== "string" || v.startsWith("v2:")) continue;
      sampled++;
      try {
        decrypt(v);
        ok++;
      } catch {
        /* counts as a failure below */
      }
    }
  }
  if (sampled >= 5) {
    const pct = Math.round((ok / sampled) * 100);
    console.log(`[reencrypt] legacy-decrypt sample: ${ok}/${sampled} ok (${pct}%)`);
    if (ok / sampled < 0.5) {
      throw new Error(
        `legacy-decrypt success ${pct}% < 50% across ${sampled} samples — WRONG ENCRYPTION_KEY? Aborting before any write.`,
      );
    }
  } else {
    console.log(`[reencrypt] legacy-decrypt sample: only ${sampled} legacy value(s) — skipping wrong-key gate.`);
  }
}

async function main() {
  const apply = process.argv.includes("--apply");

  console.log(`\n[reencrypt] mode: ${apply ? "APPLY (writes v2)" : "DRY RUN (reads only)"}`);
  console.log("[reencrypt] running preflight checks…\n");
  await preflight();

  console.log("\n[reencrypt] scanning columns…");
  const totals = zero();
  const rowFor = (s: Stats) =>
    `scanned=${s.scanned} alreadyV2=${s.alreadyV2} converted=${s.converted} raced=${s.raced} plaintext=${s.plaintext} empty=${s.empty} failed=${s.failed}`;

  for (const spec of COLUMNS) {
    const s = await migrateColumn(spec, apply);
    console.log(`  ${spec.table}.${spec.field.padEnd(18)} ${rowFor(s)}`);
    (Object.keys(totals) as (keyof Stats)[]).forEach((k) => (totals[k] += s[k]));
  }

  console.log(`\n[reencrypt] TOTAL ${rowFor(totals)}`);
  console.log(
    "[reencrypt] legend: converted = rows " +
      (apply ? "written to v2" : "that WOULD be written to v2 (re-run with --apply)") +
      "; plaintext = subset of converted that was stored plaintext; failed = decrypt failed, left untouched.",
  );
  if (!apply && totals.converted > 0) {
    console.log("[reencrypt] DRY RUN — nothing was written. Re-run with --apply after a PITR snapshot.");
  }
  if (totals.failed > 0) {
    console.log(`[reencrypt] WARNING: ${totals.failed} row(s) failed to decrypt and were skipped — investigate before assuming 100% v2.`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[reencrypt] failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
