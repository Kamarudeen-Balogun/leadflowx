// ─── Admin Route Guard ───────────────────────────────────────────────────────
// Shared helper for platform-admin-only API routes (lifecycle email editor,
// analytics dashboard). Platform admins have users.role === 'admin'.

import { NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import type { AuthContext } from '@/lib/auth';

export type AdminGuardResult =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse };

export async function requireAdmin(): Promise<AdminGuardResult> {
  const auth = await getAuthContext();
  if (!auth) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (auth.userRole !== 'admin') {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { ok: true, auth };
}
