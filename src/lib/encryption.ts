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

const IV_LENGTH = 16;
// Guaranteed a real key at runtime by the guard above. The Buffer.alloc(32)
// branch is reachable ONLY during build/browser (IS_RUNTIME === false), where
// it can never touch real data — at runtime a missing key throws before here.
const KEY_BUFFER = ENCRYPTION_KEY ? Buffer.from(ENCRYPTION_KEY.slice(0, 32)) : Buffer.alloc(32);

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', KEY_BUFFER, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

export function decrypt(encryptedText: string): string {
  const parts = encryptedText.split(':');
  if (parts.length !== 2) {
    throw new Error('Invalid encrypted text format');
  }
  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv('aes-256-cbc', KEY_BUFFER, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
