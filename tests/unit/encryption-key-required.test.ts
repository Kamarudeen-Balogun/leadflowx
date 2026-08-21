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
// These tests also cover the SEC-A04 + SEC-A07 upgrade: the `v2:` ciphertext
// scheme derives its key with HKDF-SHA256 over the FULL env key (SEC-A04 — no
// raw-slice key) and seals data with authenticated AES-256-GCM (SEC-A07 — any
// tampering throws). decrypt() reads BOTH the new v2 format and the legacy
// `ivHex:ctHex` CBC format so nothing already stored breaks.
//
// encryption.ts reads process.env.ENCRYPTION_KEY once at module load and imports
// only node:crypto, so each case sets the env and re-imports with a unique query
// suffix to force a fresh module evaluation (ESM caches per resolved URL). The
// round-trip cases double as the canary: if query cache-busting ever stopped
// working, they would receive a cached errored module and fail loudly.
const MOD = "../../src/lib/encryption.ts";
const load = (tag: string) => import(`${MOD}?sec010=${tag}`);

// A key longer than 32 chars, so `.slice(0,32)` demonstrably discards entropy —
// the SEC-A04 assertions below prove the v2 key is NOT that raw slice.
const VALID_KEY = "0123456789abcdef0123456789abcdef01234567"; // 40 chars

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

test("encrypt()/decrypt() round-trips through the public API (format-agnostic across rollout phases)", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { encrypt, decrypt } = await load("roundtrip");

  const secret = "oauth-refresh-token-abc123";
  assert.equal(decrypt(encrypt(secret)), secret, "round-trip must recover the plaintext");
  assert.equal(decrypt(encrypt("")), "", "empty string must round-trip (OAuth callbacks encrypt '')");
});

test("encryptV2() emits the versioned v2:iv:tag:ct format and round-trips (incl. empty string)", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { encryptV2, decrypt } = await load("v2fmt");

  const secret = "smtp-password-9000";
  const ciphertext = encryptV2(secret);
  // iv = 12 bytes = 24 hex, tag = 16 bytes = 32 hex, ct = hex (possibly empty).
  assert.match(ciphertext, /^v2:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]*$/, "must be v2:iv:tag:ct");
  assert.equal(decrypt(ciphertext), secret, "v2 round-trip must recover the plaintext");

  const emptyCt = encryptV2("");
  assert.match(emptyCt, /^v2:[0-9a-f]{24}:[0-9a-f]{32}:$/, "empty plaintext yields empty ct segment");
  assert.equal(decrypt(emptyCt), "", "empty v2 value must round-trip");
});

test("SEC-A04: the v2 key is HKDF-derived, NOT the raw first-32-char slice and NOT the all-zero key", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { encryptV2, decrypt } = await load("seca04");

  const secret = "gmail-access-token-xyz";
  const ciphertext = encryptV2(secret);
  assert.equal(decrypt(ciphertext), secret, "the module's own derived key must recover it");

  // Manually attempt GCM decryption with the two keys the code must NOT be using.
  const tryGcm = (key: Buffer): string | null => {
    try {
      const [, ivHex, tagHex, ctHex] = ciphertext.split(":");
      const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
      d.setAuthTag(Buffer.from(tagHex, "hex"));
      return d.update(ctHex, "hex", "utf8") + d.final("utf8");
    } catch {
      return null; // wrong key -> auth failure, as expected
    }
  };

  assert.notEqual(tryGcm(Buffer.alloc(32)), secret, "must not decrypt under the all-zero key (SEC-010)");
  assert.notEqual(
    tryGcm(Buffer.from(VALID_KEY.slice(0, 32))),
    secret,
    "must not decrypt under the raw first-32-char slice (SEC-A04 — key must be HKDF-derived)",
  );
});

test("SEC-A07: any tampering with a v2 ciphertext (ct / tag / iv) is detected and throws", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { encryptV2, decrypt } = await load("seca07");

  const ciphertext = encryptV2("webhook-signing-secret");
  const [prefix, iv, tag, ct] = ciphertext.split(":");
  // Flip the first hex char of a segment to a guaranteed-different hex char.
  const flip = (h: string) => (h[0] === "a" ? "b" : "a") + h.slice(1);

  assert.throws(() => decrypt(`${prefix}:${iv}:${tag}:${flip(ct)}`), "tampered ciphertext must throw");
  assert.throws(() => decrypt(`${prefix}:${iv}:${flip(tag)}:${ct}`), "tampered auth tag must throw");
  assert.throws(() => decrypt(`${prefix}:${flip(iv)}:${tag}:${ct}`), "tampered IV must throw");
});

test("dual-read: a single decrypt() reads BOTH a legacy CBC value and a v2 value", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { encryptV2, decrypt } = await load("dualread");

  // Hand-build a legacy value exactly as the pre-migration code did: raw
  // first-32-char slice key + AES-256-CBC, format `ivHex:ctHex`.
  const legacySecret = "legacy-imap-password";
  const legacyKey = Buffer.from(VALID_KEY.slice(0, 32));
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv("aes-256-cbc", legacyKey, iv);
  const legacyValue = iv.toString("hex") + ":" + (c.update(legacySecret, "utf8", "hex") + c.final("hex"));

  assert.match(legacyValue, /^[0-9a-f]{32}:[0-9a-f]+$/, "legacy value is the old iv:ct shape");
  assert.equal(decrypt(legacyValue), legacySecret, "decrypt() must still read legacy CBC rows");
  assert.equal(decrypt(encryptV2("new-secret")), "new-secret", "and also read new v2 rows");

  // SEC-010 for the legacy branch: that same legacy value must NOT be readable
  // under the all-zero key.
  let zeroKeyRecovered: string | null = null;
  try {
    const d = crypto.createDecipheriv("aes-256-cbc", Buffer.alloc(32), iv);
    zeroKeyRecovered = d.update(legacyValue.split(":")[1], "hex", "utf8") + d.final("utf8");
  } catch {
    zeroKeyRecovered = null;
  }
  assert.notEqual(zeroKeyRecovered, legacySecret, "legacy value must not be readable with the zero key");
});

test("plaintext / malformed values throw (never silently return garbage) — the outbound-webhook fallback relies on this", async () => {
  process.env.ENCRYPTION_KEY = VALID_KEY;
  const { decrypt } = await load("malformed");

  // Callers with a plaintext fallback (e.g. outbound-webhooks.ts) treat a throw
  // as the signal to use the stored value verbatim.
  assert.throws(() => decrypt("plain-no-colon"), /Invalid encrypted text format/, "no-colon plaintext throws");
  assert.throws(() => decrypt("v2:garbage"), /Invalid encrypted text format/, "v2-prefixed wrong-arity throws");
  assert.throws(() => decrypt("a:b:c"), /Invalid encrypted text format/, "3-part non-v2 value throws");
});
