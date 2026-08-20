// The session HMAC key. In production a missing key must fail closed — a public
// default would let anyone forge `lfx_session` cookies. Outside production we
// fall back to a dev constant so local/test runs work without extra setup.
import { timingSafeEqual } from './constant-time';

const SECRET = (() => {
  const key = process.env.API_SECRET;
  if (key) return key;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('API_SECRET is required in production (session signing key).');
  }
  return 'dev-secret-change-in-production';
})();

export interface SessionPayload {
  userId: string;
  email: string;
  exp: number; // expiry timestamp
  /**
   * Session epoch (SEC-A15). Snapshot of User.sessionEpoch at mint time; the
   * cookie is rejected in getAuthContext once the stored epoch moves past it
   * (logout / password-reset). Optional so cookies minted before this field
   * existed still parse — a missing epoch is treated as 0.
   */
  epoch?: number;
}

const COOKIE_NAME = 'lfx_session';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

// Convert string to Uint8Array (Edge Runtime compatible)
function stringToUint8Array(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

// Convert ArrayBuffer to hex string
function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Create HMAC-SHA256 signature using Web Crypto API (Edge Runtime compatible)
async function createSignature(data: string): Promise<string> {
  const keyData = stringToUint8Array(SECRET);
  const key = await crypto.subtle.importKey(
    'raw',
    keyData.buffer as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const dataBuffer = stringToUint8Array(data);
  const signature = await crypto.subtle.sign('HMAC', key, dataBuffer.buffer as ArrayBuffer);
  return bufferToHex(signature);
}

// Constant-time HMAC comparison lives in ./constant-time (SEC-A23) so the
// session cookie, cron secret, and API-key checks all share one audited
// implementation.

// Base64 encode (Edge Runtime compatible)
function base64Encode(str: string): string {
  return btoa(str);
}

// Base64 decode (Edge Runtime compatible)
function base64Decode(encoded: string): string {
  return atob(encoded);
}

export async function createSessionCookie(userId: string, email: string, epoch = 0): Promise<string> {
  const payload: SessionPayload = {
    userId,
    email,
    exp: Date.now() + SESSION_DURATION,
    epoch,
  };
  const json = JSON.stringify(payload);
  const encoded = base64Encode(json);
  const sig = await createSignature(encoded);
  return `${encoded}.${sig}`;
}

export async function verifySessionCookie(cookie: string | undefined): Promise<SessionPayload | null> {
  if (!cookie) return null;

  const parts = cookie.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = await createSignature(encoded);
  if (!timingSafeEqual(sig, expectedSig)) return null;

  try {
    const payload: SessionPayload = JSON.parse(base64Decode(encoded));
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(cookies: { get(name: string): { value: string } | undefined }): Promise<SessionPayload | null> {
  const cookie = cookies.get(COOKIE_NAME);
  return verifySessionCookie(cookie?.value);
}

export function clearSessionCookie(): { name: string; value: string; options: { maxAge: number; path: string } } {
  return { name: COOKIE_NAME, value: '', options: { maxAge: 0, path: '/' } };
}