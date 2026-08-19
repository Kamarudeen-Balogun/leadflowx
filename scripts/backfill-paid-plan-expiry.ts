/**
 * One-time backfill for SEC-006: lapse legacy paid plans that never had an expiry.
 *
 * Before this fix, assigning a paid plan (monthly/yearly) left `subscriptionEndsAt`
 * NULL forever, which the credit gate read as "active, never charge" — unlimited
 * paid usage for free. Now NULL == lapsed everywhere. This script finds the paid
 * orgs still sitting at NULL and stamps a short grace expiry (now + 14 days) so
 * they get a runway to convert rather than lapsing instantly on deploy.
 *
 * OPERATOR NOTE: re-grant any LEGITIMATE comped accounts a real expiry via the
 * admin tool (POST /api/flow/plans) BEFORE running this — anything you don't
 * re-grant will be given only the 14-day grace and then start metering credits.
 *
 * Dry-run by default (prints the count, writes nothing). Apply with --apply:
 *   npx tsx scripts/backfill-paid-plan-expiry.ts            # dry run
 *   npx tsx scripts/backfill-paid-plan-expiry.ts --apply    # perform the update
 */
import { prisma } from "../src/lib/prisma";

const GRACE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

async function main() {
  const apply = process.argv.includes("--apply");

  const where = {
    plan: { in: ["monthly", "yearly"] },
    subscriptionEndsAt: null,
  } as const;

  const affected = await prisma.organization.count({ where });

  if (affected === 0) {
    console.log("[backfill-expiry] no paid+null orgs found — nothing to do.");
    return;
  }

  const graceUntil = new Date(Date.now() + GRACE_DAYS * DAY_MS);

  if (!apply) {
    console.log(
      `[backfill-expiry] DRY RUN — ${affected} paid org(s) with NULL subscriptionEndsAt`,
    );
    console.log(
      `[backfill-expiry] would set subscriptionEndsAt = ${graceUntil.toISOString()} (now + ${GRACE_DAYS}d).`,
    );
    console.log("[backfill-expiry] re-run with --apply to write.");
    return;
  }

  const result = await prisma.organization.updateMany({
    where,
    data: { subscriptionEndsAt: graceUntil },
  });

  console.log(
    `[backfill-expiry] APPLIED — set subscriptionEndsAt = ${graceUntil.toISOString()} on ${result.count} org(s).`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[backfill-expiry] failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
