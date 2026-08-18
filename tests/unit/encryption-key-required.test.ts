import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// Regression tests for SEC-010 — encryption.ts silently fell back to a 32-byte
// ALL-ZERO AES-256 key whenever ENCRYPTION_KEY was unset/empty (the old
// `Buffer.alloc(32)` fallback). Every credential it encrypted at runtime (OAuth
// refresh tokens, IMAP/SMTP passwords) was therefore sealed under a
// publicly-known key that anyone holding the ciphertext could reverse. The fix
// HARD-FAILS at module load (runtime only) when the key is missing/empty/shorter
// than 32 chars, before the key buffer is ever built.
//
// encryption.ts reads process.env.ENCRYPTION_KEY once at module load and imports
// only node:crypto, so each case sets the env and re-imports with a unique query
// suffix to force a fresh module evaluation (ESM caches per resolved URL). The
// final round-trip case doubles as the canary: if query cache-busting ever
// stopped working, it would receive a cached errored module and fail loudly.
const MOD = "../../src/lib/encryption.ts";
const load = (tag: string) => import(`${MOD}?sec010=${tag}`);

test("THE EXPLOIT: a missing ENCRYPTION_KEY refuses to boot instead of using an all-zero key", async () => {
  delete process.env.ENCRYPTION_KEY;
  await assert.rejects(load("missing"), /ENCRYPTION_KEY/);
});

test("an empty ENCRYPTION_KEY refuses to boot", async () => {
  process.env.ENCRYPTION_KEY = "";
  await assert.rejects(load("empty"), /ENCRYPTION_KEY/);
});

test("a too-short ENCRYPTION_KEY (< 32 chars) refuses to boot", async () => {
  process.env.ENCRYPTION_KEY = "too-short-key";
  await assert.rejects(load("short"), /at least 32 characters/);
});

test("a valid 32-char key round-trips and does NOT use the all-zero fallback key", async () => {
  process.env.ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef"; // exactly 32 chars
  const { encrypt, decrypt } = await load("valid");

  const secret = "oauth-refresh-token-abc123";
  const ciphertext = encrypt(secret);
  assert.equal(decrypt(ciphertext), secret, "round-trip must recover the plaintext");
  assert.match(ciphertext, /^[0-9a-f]{32}:[0-9a-f]+$/, "ciphertext must be iv:hex");

  // Prove the REAL key was used, not the old all-zero fallback: the same
  // ciphertext must NOT decrypt under a 32-byte zero key.
  const [ivHex, dataHex] = ciphertext.split(":");
  let recoveredWithZeroKey: string | null = null;
  try {
    const d = crypto.createDecipheriv("aes-256-cbc", Buffer.alloc(32), Buffer.from(ivHex, "hex"));
    recoveredWithZeroKey = d.update(dataHex, "hex", "utf8") + d.final("utf8");
  } catch {
    recoveredWithZeroKey = null; // wrong key -> bad padding, as expected
  }
  assert.notEqual(recoveredWithZeroKey, secret, "ciphertext must not be readable with the zero key");
});
