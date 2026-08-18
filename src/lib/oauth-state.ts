import crypto from 'crypto';
import { getAuthContext } from './auth';

/**
 * Signed OAuth `state` for the connect-an-integration flows (gmail / linkedin /
 * twitter callbacks).
 *
 * The provider echoes `state` back to our callback verbatim, so it must NOT be
 * trusted as a plaintext org id — that let an attacker (a) forge `state=<any
 * org>` to bind their mailbox into a victim's workspace, or (b) mint a state for
 * their OWN org and trick a victim into completing consent, silently linking the
 * victim's mailbox into the attacker's workspace (OAuth login-CSRF).
 *
 * Defenses, both applied at the callback via `resolveConnectState`:
 *  1. The state is HMAC-signed and time-boxed, so it can't be forged or replayed
 *     — only our connect routes (which require auth) can mint one.
 *  2. It is bound to the initiating user + active org and re-checked against the
 *     LIVE session. The callback is a top-level GET redirect, so the
 *     SameSite=Lax `lfx_session` cookie is present; requiring the same user and
 *     org kills both CSRF directions above (fails closed if no session).
 */

const STATE_TTL_MS = 15 * 60 * 1000; // states are consumed within seconds; 15m covers slow consent
const CONTEXT = 'oauth-connect-state.v1'; // domain-separates this HMAC from the session cookie's

// Reuse the session signing secret — guaranteed present in production (see
// src/lib/session.ts) — with a context prefix so the two HMAC uses never collide.
function signingKey(): string {
  const key = process.env.API_SECRET;
  if (key) return key;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('API_SECRET is required in production (OAuth state signing key).');
  }
  return 'dev-secret-change-in-production';
}

function sign(payloadB64: string): string {
  return crypto.createHmac('sha256', signingKey()).update(`${CONTEXT}.${payloadB64}`).digest('hex');
}

/** Mint a signed state binding this connect flow to the initiating user + org. */
export function signOAuthState(organizationId: string, userId: string): string {
  const payload = JSON.stringify({
    o: organizationId,
    u: userId,
    t: Date.now(),
    n: crypto.randomBytes(8).toString('hex'),
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  return `${payloadB64}.${sign(payloadB64)}`;
}

/** Verify signature + freshness only (no session check). Returns null on any failure. */
export function readOAuthState(
  state: string | null | undefined,
): { organizationId: string; userId: string } | null {
  if (!state || typeof state !== 'string') return null;
  const dot = state.indexOf('.');
  if (dot < 1 || dot === state.length - 1) return null;

  const payloadB64 = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  const expected = sign(payloadB64);

  // Constant-time comparison; length guard first so timingSafeEqual won't throw.
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    typeof (parsed as any).o !== 'string' ||
    typeof (parsed as any).u !== 'string' ||
    typeof (parsed as any).t !== 'number'
  ) {
    return null;
  }

  const age = Date.now() - (parsed as any).t;
  if (age < -60_000 || age > STATE_TTL_MS) return null; // expired, or minted in the future (clock skew)

  return { organizationId: (parsed as any).o, userId: (parsed as any).u };
}

/**
 * Full callback-side check: verify the signed state, then bind it to the live
 * session. Returns the org the tokens may be written to, or an error slug the
 * caller maps to a redirect. This is the single choke point every connect
 * callback must go through before persisting OAuth tokens.
 */
export async function resolveConnectState(
  state: string | null | undefined,
): Promise<{ ok: true; organizationId: string; userId: string } | { ok: false; error: string }> {
  const decoded = readOAuthState(state);
  if (!decoded) return { ok: false, error: 'invalid_state' };

  // The connect callback is a top-level GET redirect from the provider, so the
  // SameSite=Lax session cookie rides along. Require the SAME authenticated user
  // who initiated, operating in the SAME active org the state was minted for.
  // Both sides resolve identity through getAuthContext, so this fails closed for
  // an anonymous browser and rejects a state completed under a different login.
  const auth = await getAuthContext();
  if (!auth || auth.userId !== decoded.userId || auth.organizationId !== decoded.organizationId) {
    return { ok: false, error: 'session_mismatch' };
  }

  return { ok: true, organizationId: auth.organizationId, userId: auth.userId };
}
