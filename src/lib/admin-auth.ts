// ─── Admin Route Guard ───────────────────────────────────────────────────────
// Shared helper for platform-admin-only API routes (lifecycle email editor,
// analytics dashboard, deletion-request queue, feedback, plans).
//
// Platform admins are identified by the PERSISTENT `User.role === 'admin'`,
// surfaced as `auth.isPlatformAdmin`. This must NOT key off the org-scoped
// `userRole`: that resolves from the active workspace membership, so any
// teammate granted the ordinary org 'admin' role would otherwise inherit
// platform god-mode (SEC-001).

import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import type { AuthContext } from '@/lib/auth';

export type AdminGuardResult =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse };

// `getAuth` is injectable purely so the guard's decision can be unit-tested
// without a live session; production callers use the default (getAuthContext).
export async function requireAdmin(
  getAuth: () => Promise<AuthContext | null> = getAuthContext,
): Promise<AdminGuardResult> {
  const auth = await getAuth();
  if (!auth) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (!auth.isPlatformAdmin) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { ok: true, auth };
}
