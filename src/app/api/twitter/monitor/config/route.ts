import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import {
  getTwitterMonitorConfig,
  saveTwitterMonitorConfig,
  monitorTwitterForLeads,
  DEFAULT_MONITOR_CONFIG,
  type TwitterMonitorConfig,
} from '@/lib/twitter-monitor';

// ── Twitter Monitor Config ───────────────────────────────────────────────────
// Per-organization settings for the automated monitoring cron. Stored in
// app_settings (no schema migration). All handlers are org-scoped via the
// session — a user only ever reads/writes their own org's config.
//
// GET  → current config
// PUT  → save config (enable toggle, search queries, mentions, max results)
// POST → "Run now": run the saved config immediately (force-runs even if the
//        enable toggle is off, so users can test their queries).

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const config = await getTwitterMonitorConfig(auth.organizationId);
  return NextResponse.json({ config });
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  // Normalize + clamp everything server-side; never trust the client shape.
  const rawQueries: string[] = Array.isArray(body.searchQueries)
    ? (body.searchQueries as unknown[])
        .filter((q): q is string => typeof q === 'string')
        .map((q) => q.trim())
        .filter(Boolean)
    : [];

  const config: TwitterMonitorConfig = {
    enabled: !!body.enabled,
    searchQueries: Array.from(new Set(rawQueries)).slice(0, 20),
    trackMentions: !!body.trackMentions,
    maxResultsPerQuery:
      Number.isFinite(body.maxResultsPerQuery) && body.maxResultsPerQuery > 0
        ? Math.min(Math.floor(body.maxResultsPerQuery), 100)
        : DEFAULT_MONITOR_CONFIG.maxResultsPerQuery,
  };

  await saveTwitterMonitorConfig(auth.organizationId, config);
  return NextResponse.json({ config });
}

export async function POST() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const result = await monitorTwitterForLeads(auth.organizationId, { force: true });
    if (!result.ran) {
      const messages: Record<string, string> = {
        nothing_to_monitor: 'Add at least one search query or enable mention tracking first.',
        not_connected: 'Connect your X / Twitter account first.',
      };
      return NextResponse.json(
        { success: false, ran: false, reason: result.reason, message: messages[result.reason || ''] || 'Nothing to run.' },
        { status: 400 },
      );
    }
    return NextResponse.json({ success: true, ran: true, processed: result.processed });
  } catch (err: any) {
    console.error('Twitter monitor run-now error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to run monitor' }, { status: 500 });
  }
}
