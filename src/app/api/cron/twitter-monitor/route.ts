import { NextRequest, NextResponse } from 'next/server';
import { assertCronAuth } from '@/lib/cron-auth';
import { monitorAllTwitterAccounts } from '@/lib/twitter-monitor';

// ── Twitter Monitor Cron ─────────────────────────────────────────────────────
// Sweeps every organization with an active Twitter account and, for those that
// have enabled monitoring in the Workflows → Twitter Automation hub, imports new
// leads from their configured search queries and @-mentions.
//
// Each org self-gates on its own saved config (app_settings key `twitter_monitor`),
// so disabled orgs cost nothing but a config lookup. No credits are ever charged.
//
// POST /api/cron/twitter-monitor
// Headers: Authorization: Bearer <CRON_SECRET>

export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const summary = await monitorAllTwitterAccounts();
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    console.error('[Cron] twitter-monitor failed:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Twitter monitor failed' },
      { status: 500 },
    );
  }
}
