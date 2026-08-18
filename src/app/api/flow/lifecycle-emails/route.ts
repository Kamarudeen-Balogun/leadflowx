import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { sanitizeString } from '@/lib/sanitize';
import { getMarketingControls, setMarketingControls } from '@/lib/marketing-email';

// ─── Admin Lifecycle Email Editor API ────────────────────────────────────────
// Platform admins manage the product's own lifecycle/marketing emails. Each row
// is one VARIANT for a segment; multiple active variants rotate per user. When a
// segment has no active variant, the sender falls back to the hardcoded default.
//
// GET    -> all variants grouped by segment (+ the list of known segments + controls)
// POST   -> create a variant
// PUT    -> update a variant
// PATCH  -> update platform controls (master switch / paused segments)
// DELETE -> remove a variant (?id=...)

// Segments that receive proactive lifecycle email (mirrors getSegmentEmail in
// src/lib/email-service.ts — segments not listed here get no marketing email).
export const LIFECYCLE_SEGMENTS = [
  { segment: 'new_onboarding', label: 'New onboarding', description: 'New user still setting up' },
  { segment: 'upgrade_candidate', label: 'Upgrade candidate', description: 'Free user hitting limits' },
  { segment: 'high_value_prospect', label: 'High-value prospect', description: 'High potential to convert' },
  { segment: 'trial_expired', label: 'Trial expired', description: "Trial ended, didn't convert" },
  { segment: 'dormant', label: 'Dormant', description: 'Signed up but never really used' },
  { segment: 're_engagement', label: 'Re-engagement', description: 'Inactive user worth winning back' },
  { segment: 'at_risk_churn', label: 'At risk of churn', description: 'Was active, now declining' },
  { segment: 'active_power_user', label: 'Active power user', description: 'High engagement, paying' },
];

const KNOWN_SEGMENTS = new Set(LIFECYCLE_SEGMENTS.map((s) => s.segment));
const MAX_BODY = 50_000;
const MAX_SUBJECT = 300;
const MAX_LABEL = 120;

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const variants = await prisma.lifecycleEmailTemplate.findMany({
    orderBy: [{ segment: 'asc' }, { createdAt: 'asc' }],
  });

  const controls = await getMarketingControls();
  return NextResponse.json({ segments: LIFECYCLE_SEGMENTS, variants, controls });
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const segment = sanitizeString(String(body.segment || ''));
  if (!KNOWN_SEGMENTS.has(segment)) {
    return NextResponse.json({ error: 'Unknown segment' }, { status: 400 });
  }

  const label = sanitizeString(String(body.label || '')).slice(0, MAX_LABEL) || 'Untitled variant';
  const subject = String(body.subject || '').slice(0, MAX_SUBJECT).trim();
  const emailBody = String(body.body || '').slice(0, MAX_BODY).trim();
  if (!subject || !emailBody) {
    return NextResponse.json({ error: 'Subject and body are required' }, { status: 400 });
  }
  const weight = Math.min(100, Math.max(1, Number(body.weight) || 1));
  const isActive = body.isActive !== false;

  const created = await prisma.lifecycleEmailTemplate.create({
    data: { segment, label, subject, body: emailBody, weight, isActive },
  });

  return NextResponse.json({ variant: created }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const existing = await prisma.lifecycleEmailTemplate.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (body.label !== undefined) data.label = sanitizeString(String(body.label)).slice(0, MAX_LABEL) || existing.label;
  if (body.subject !== undefined) {
    const s = String(body.subject).slice(0, MAX_SUBJECT).trim();
    if (!s) return NextResponse.json({ error: 'Subject cannot be empty' }, { status: 400 });
    data.subject = s;
  }
  if (body.body !== undefined) {
    const b = String(body.body).slice(0, MAX_BODY).trim();
    if (!b) return NextResponse.json({ error: 'Body cannot be empty' }, { status: 400 });
    data.body = b;
  }
  if (body.weight !== undefined) data.weight = Math.min(100, Math.max(1, Number(body.weight) || 1));
  if (body.isActive !== undefined) data.isActive = body.isActive !== false;

  const updated = await prisma.lifecycleEmailTemplate.update({ where: { id }, data });
  return NextResponse.json({ variant: updated });
}

// Update platform-global controls: the master on/off switch and the set of
// paused segments. Distinct from a variant's `isActive` — this actually stops
// sends (default included), where `isActive` only removes the custom copy.
export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const patch: { globalEnabled?: boolean; pausedSegments?: string[] } = {};

  if (body.globalEnabled !== undefined) {
    patch.globalEnabled = body.globalEnabled !== false;
  }
  if (body.pausedSegments !== undefined) {
    if (!Array.isArray(body.pausedSegments)) {
      return NextResponse.json({ error: 'pausedSegments must be an array' }, { status: 400 });
    }
    // Only persist known segments, so a typo can't silently pause "nothing".
    patch.pausedSegments = body.pausedSegments
      .map((s: unknown) => String(s))
      .filter((s: string) => KNOWN_SEGMENTS.has(s));
  }

  const controls = await setMarketingControls(patch);
  return NextResponse.json({ controls });
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const id = request.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  await prisma.lifecycleEmailTemplate.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ success: true });
}
