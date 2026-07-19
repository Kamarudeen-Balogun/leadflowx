import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';
import { checkRateLimit, sanitizePlainText } from '@/lib/sanitize';

// ─── Usage Telemetry Ingestion ───────────────────────────────────────────────
// Lightweight, fire-and-forget product-usage events (page views, feature clicks)
// from the client. Powers the admin analytics "feature usage" view. Stores no
// PII beyond the authenticated user/org id.
//
// POST /api/events/track  { events: [{ event, path?, label?, metadata? }] }
//
// Design notes:
// - Best-effort: never blocks the UI. Always returns quickly; errors are swallowed.
// - Attribution comes from the server-side session, not the client payload, so a
//   client can't spoof another user's id.
// - Rate-limited per user/IP to prevent a runaway client flooding the table.

const ALLOWED_EVENTS = new Set(['page_view', 'feature_click']);
const MAX_BATCH = 20;
const MAX_STR = 256;
const MAX_META = 1000;

function clip(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  // Strip control chars / tags / injection vectors before storing. These land
  // in the admin analytics UI, so keep them plain text (store-clean-text).
  const t = sanitizePlainText(v).trim();
  if (!t) return null;
  return t.slice(0, max);
}

export async function POST(request: NextRequest) {
  // Attribution from the session (may be null for logged-out/public surfaces).
  const auth = await getAuthContext().catch(() => null);

  // Rate-limit by user when known, else by IP.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rlKey = `track:${auth?.userId || ip}`;
  const rl = checkRateLimit(rlKey, 120, 60_000);
  if (!rl.allowed) {
    // Silently accept-but-drop; the client shouldn't retry telemetry.
    return NextResponse.json({ ok: true, dropped: true });
  }

  const body = await request.json().catch(() => null);
  const rawEvents = Array.isArray(body?.events) ? body.events : [];
  if (rawEvents.length === 0) {
    return NextResponse.json({ ok: true, stored: 0 });
  }

  interface UsageRow {
    userId: string | null;
    organizationId: string | null;
    event: string;
    path: string | null;
    label: string | null;
    metadata: string | null;
  }

  const rows: UsageRow[] = [];
  for (const e of rawEvents.slice(0, MAX_BATCH) as Record<string, unknown>[]) {
    const event = clip(e.event, 64);
    if (!event || !ALLOWED_EVENTS.has(event)) continue;
    let metadata: string | null = null;
    if (e.metadata != null) {
      try {
        metadata = JSON.stringify(e.metadata).slice(0, MAX_META);
      } catch {
        metadata = null;
      }
    }
    rows.push({
      userId: auth?.userId ?? null,
      organizationId: auth?.organizationId ?? null,
      event,
      path: clip(e.path, MAX_STR),
      label: clip(e.label, MAX_STR),
      metadata,
    });
  }

  if (rows.length === 0) {
    return NextResponse.json({ ok: true, stored: 0 });
  }

  try {
    await prisma.usageEvent.createMany({ data: rows });
  } catch (err) {
    // Telemetry must never surface as a user-facing error.
    console.error('[events/track] store failed:', err);
    return NextResponse.json({ ok: true, stored: 0 });
  }

  return NextResponse.json({ ok: true, stored: rows.length });
}
