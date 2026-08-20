import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from './constant-time';

// ── Cron Route Authentication ───────────────────────────────────────────────────
// Every /api/cron/* route is a scheduled job trigger, not a user-facing endpoint.
// Supabase pg_cron calls them over HTTP with `Authorization: Bearer <CRON_SECRET>`.
// This helper enforces that contract so the routes can't be triggered by anyone
// who happens to know the URL.
//
// Behaviour:
//   - If CRON_SECRET is unset, we FAIL CLOSED (401). A scheduled job with no
//     shared secret is a misconfiguration, not an open invitation.
//   - The bearer token must match CRON_SECRET exactly.
//
// Usage:
//   const denied = assertCronAuth(request);
//   if (denied) return denied;

export function assertCronAuth(request: NextRequest): NextResponse | null {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error('[Cron] CRON_SECRET is not set — refusing to run the job');
    return NextResponse.json(
      { success: false, error: 'Cron is not configured' },
      { status: 401 },
    );
  }

  const authHeader = request.headers.get('authorization');
  // Constant-time compare (SEC-A23) so a caller can't recover CRON_SECRET by
  // measuring how long a wrong Bearer token takes to be rejected.
  if (!authHeader || !timingSafeEqual(authHeader, `Bearer ${cronSecret}`)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 },
    );
  }

  return null;
}
