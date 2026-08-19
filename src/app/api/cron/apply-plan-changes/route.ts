import { NextRequest, NextResponse } from 'next/server';
import { assertCronAuth } from '@/lib/cron-auth';
import { applyDuePlanChanges } from '@/lib/apply-plan-changes';

// ── Apply Plan Changes Cron (SEC-006) ────────────────────────────────────────
// Flips scheduled "let my current plan finish first" switches once the current
// subscription window has closed: for each org with a pendingPlan whose
// subscriptionEndsAt has passed, set plan = pendingPlan, recompute limits, stamp
// a fresh window, and clear pendingPlan. Charges nothing.
//
// POST /api/cron/apply-plan-changes
// Headers: Authorization: Bearer <CRON_SECRET>

export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const result = await applyDuePlanChanges();
    if (result.applied > 0) {
      console.log(`[Cron] apply-plan-changes: switched ${result.applied} org(s)`);
    }
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error('[Cron] apply-plan-changes failed:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'apply-plan-changes failed' },
      { status: 500 },
    );
  }
}
