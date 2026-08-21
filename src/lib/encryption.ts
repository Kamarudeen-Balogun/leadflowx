import crypto from 'crypto';

// CRITICAL: ENCRYPTION_KEY must be set in environment.
// Never use a hardcoded fallback — if this is missing, the app must refuse to start.
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

// Only validate during runtime (not during build)
// During build (next build), we skip validation to allow the build to complete
// The app will fail at runtime if ENCRYPTION_KEY is not set
const IS_BUILD_TIME = typeof process.env.NEXT_PHASE === 'string' && process.env.NEXT_PHASE.includes('generate');
const IS_BROWSER = typeof window !== 'undefined';
const IS_RUNTIME = !IS_BUILD_TIME && !IS_BROWSER;

// At runtime the key is MANDATORY. A missing/empty/short key must HARD-FAIL —
// never silently fall back to a predictable key, which would encrypt every
// stored credential (OAuth tokens, IMAP/SMTP passwords) under a publicly-known
// value that anyone with the ciphertext could reverse (SEC-010). Build and
// browser phases skip this so `next build` and client bundles can import the
// module without the secret; encrypt()/decrypt() are never run on real data in
// those phases.
if (IS_RUNTIME && (!ENCRYPTION_KEY || ENCRYPTION_KEY.length < 32)) {
  throw new Error(
    'FATAL: ENCRYPTION_KEY must be set to at least 32 characters' +
      (ENCRYPTION_KEY ? ` (current: ${ENCRYPTION_KEY.length})` : ' (currently unset)') +
      '. Generate a secure random key with: openssl rand -hex 32',
  );
}

// ── Two ciphertext schemes coexist during and after the migration ────────────
// v2 (SEC-A04 + SEC-A07 fix): key is HKDF-SHA256-derived from the FULL key and
// data is sealed with AES-256-GCM (authenticated). Format: `v2:ivHex:tagHex:ctHex`.
// legacy: key is the raw first-32-chars of ENCRYPTION_KEY and data is AES-256-CBC
// (unauthenticated). Format: `ivHex:ctHex`. decrypt() reads BOTH so nothing
// already stored breaks; encrypt() flips from legacy→v2 in the second rollout
// deploy (see the note on encrypt() below). The legacy path must stay until a
// separate cleanup confirms 100% of stored rows are v2.

const IV_LENGTH = 16; // legacy AES-256-CBC IV
const GCM_IV_LENGTH = 12; // AES-256-GCM standard IV (NIST SP 800-38D)

// Legacy key — MUST remain byte-for-byte the raw first-32-chars slice, or every
// existing CBC-encrypted row becomes unreadable. Do not "improve" this.
const KEY_LEGACY = ENCRYPTION_KEY ? Buffer.from(ENCRYPTION_KEY.slice(0, 32)) : Buffer.alloc(32);

// v2 key — HKDF-SHA256 over the FULL key (SEC-A04: consumes the key's entire
// entropy instead of a raw 32-char slice). Fixed non-secret salt/info make the
// derivation deterministic across every serverless instance and the re-encrypt
// script. Guarded exactly like KEY_LEGACY: hkdfSync() throws on an empty IKM, so
// during build/browser (where the key may be unset) we must fall back to the
// all-zero buffer, which — as with KEY_LEGACY — never touches real data because
// the runtime guard above hard-fails first.
const HKDF_SALT = Buffer.from('leadflowx.enc.v2');
const HKDF_INFO = Buffer.from('credential-at-rest-v2');
const KEY_V2 = ENCRYPTION_KEY
  ? Buffer.from(crypto.hkdfSync('sha256', Buffer.from(ENCRYPTION_KEY, 'utf8'), HKDF_SALT, HKDF_INFO, 32))
  : Buffer.alloc(32);

// v2 writer — HKDF key + AES-256-GCM. Always emits the versioned `v2:` format.
// Used directly by the re-encrypt script, and by encrypt() once the rollout
// flips writes to v2.
export function encryptV2(text: string): string {
  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY_V2, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  // ct may be empty (encrypt('') is called with `token || ''` in OAuth callbacks);
  // the trailing empty segment is intentional and round-trips through decrypt().
  return `v2:${iv.toString('hex')}:${tag}:${encrypted}`;
}

// NOTE (rollout): during Deploy 1 this still writes the LEGACY CBC format, so
// that older in-flight serverless instances (which only know the legacy scheme)
// can read anything a newer instance writes during the deploy overlap. Deploy 2
// flips the body to `return encryptV2(text);` once dual-read is confirmed live
// everywhere. Its signature never changes, so no call site is affected.
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', KEY_LEGACY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

// Reads BOTH schemes, routed by the `v2:` prefix. A legacy CBC value starts with
// a hex IV char (never `v`), so it can never be misrouted to the v2 branch. Any
// value that is neither valid v2 nor a 2-part legacy string THROWS — this is
// relied on by callers with a plaintext fallback (e.g. outbound-webhooks.ts),
// where a throw is the signal to treat the stored value as raw plaintext. GCM
// authentication guarantees a throw on tampered/garbage v2 input; it never
// silently returns garbage.
export function decrypt(encryptedText: string): string {
  if (encryptedText.startsWith('v2:')) {
    const parts = encryptedText.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted text format');
    }
    const [, ivHex, tagHex, ctHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY_V2, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex')); // MUST precede final()
    let decrypted = decipher.update(ctHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  const parts = encryptedText.split(':');
  if (parts.length !== 2) {
    throw new Error('Invalid encrypted text format');
  }
  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv('aes-256-cbc', KEY_LEGACY, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
