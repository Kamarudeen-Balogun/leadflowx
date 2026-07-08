import { createHmac } from 'crypto';

const SECRET = process.env.API_SECRET || 'dev-secret-change-in-production';

export interface SessionPayload {
  userId: string;
  email: string;
  exp: number; // expiry timestamp
}

const COOKIE_NAME = 'lfx_session';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

export function createSessionCookie(userId: string, email: string): string {
  const payload: SessionPayload = {
    userId,
    email,
    exp: Date.now() + SESSION_DURATION,
  };
  const json = JSON.stringify(payload);
  const encoded = Buffer.from(json).toString('base64');
  const sig = createHmac('sha256', SECRET).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

export function verifySessionCookie(cookie: string | undefined): SessionPayload | null {
  if (!cookie) return null;

  const parts = cookie.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = createHmac('sha256', SECRET).update(encoded).digest('hex');
  if (sig !== expectedSig) return null;

  try {
    const payload: SessionPayload = JSON.parse(Buffer.from(encoded, 'base64').toString());
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getSessionFromCookies(cookies: { get(name: string): { value: string } | undefined }): SessionPayload | null {
  const cookie = cookies.get(COOKIE_NAME);
  return verifySessionCookie(cookie?.value);
}

export function clearSessionCookie(): { name: string; value: string; options: { maxAge: number; path: string } } {
  return { name: COOKIE_NAME, value: '', options: { maxAge: 0, path: '/' } };
}
