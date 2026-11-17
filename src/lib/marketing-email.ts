import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { SITE_URL } from '@/lib/site';

// ── Marketing / Lifecycle Email Policy ──────────────────────────────────────────
// Segment and digest emails are marketing email. They must be rate-limited and
// respect opt-out, or a daily cron torches sender reputation by mailing every
// user every day. Transactional email (verification, password reset, welcome)
// does NOT go through here.

// No user receives more than one marketing email within this window.
export const MARKETING_COOLDOWN_DAYS = 7;

// The same segment is not repeated to a user within this window (a longer guard
// on top of the global cooldown, so we don't loop the same nudge every week).
export const SEGMENT_REPEAT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

interface EligibilityUser {
  id: string;
  marketingOptOut: boolean;
}

// Decide whether a marketing email for `segment` may be sent to a user right now.
// Checks, in order: explicit opt-out, global cooldown, per-segment repeat guard.
export async function canSendMarketingEmail(
  user: EligibilityUser,
  segment: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (user.marketingOptOut) {
    return { ok: false, reason: 'opted_out' };
  }

  const now = Date.now();

  const lastAny = await prisma.marketingEmailLog.findFirst({
    where: { userId: user.id },
    orderBy: { sentAt: 'desc' },
    select: { sentAt: true },
  });
  if (lastAny && now - lastAny.sentAt.getTime() < MARKETING_COOLDOWN_DAYS * DAY_MS) {
    return { ok: false, reason: 'cooldown' };
  }

  const lastSameSegment = await prisma.marketingEmailLog.findFirst({
    where: { userId: user.id, segment },
    orderBy: { sentAt: 'desc' },
    select: { sentAt: true },
  });
  if (lastSameSegment && now - lastSameSegment.sentAt.getTime() < SEGMENT_REPEAT_DAYS * DAY_MS) {
    return { ok: false, reason: 'segment_repeat' };
  }

  return { ok: true };
}

// Record that a marketing email was sent, so future cooldown checks see it.
// `templateId` links to the lifecycle_email_templates variant used, or null when
// the hardcoded default was sent — this is what powers per-user variant rotation.
export async function logMarketingEmail(
  userId: string,
  segment: string,
  subject: string,
  templateId?: string | null,
): Promise<void> {
  await prisma.marketingEmailLog.create({
    data: { userId, segment, subject, templateId: templateId ?? null },
  });
}

// Return a stable per-user unsubscribe token, minting one on first use.
export async function getOrCreateUnsubscribeToken(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { unsubscribeToken: true },
  });
  if (user?.unsubscribeToken) return user.unsubscribeToken;

  const token = randomBytes(24).toString('hex');
  await prisma.user.update({
    where: { id: userId },
    data: { unsubscribeToken: token },
  });
  return token;
}

// Build the public one-click unsubscribe URL for a token.
export function unsubscribeUrl(token: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || SITE_URL).replace(/\/$/, '');
  return `${base}/api/unsubscribe/marketing?token=${encodeURIComponent(token)}`;
}

// ── Admin lifecycle-email controls ──────────────────────────────────────────────
// A real off-switch, distinct from the per-variant `isActive` toggle. Turning all
// variants off only removes the *custom copy* — the sender still falls back to the
// hardcoded default. These two controls, stored platform-globally in app_settings
// (organizationId = null), actually STOP sends before any template is chosen:
//   • the master switch halts every lifecycle email at once;
//   • a paused segment sends nothing to that segment (default included).
// Both are checked in the send loop BEFORE template selection.
const GLOBAL_ENABLED_KEY = 'lifecycle_emails_enabled';
const PAUSED_SEGMENTS_KEY = 'lifecycle_paused_segments';

export interface MarketingControls {
  globalEnabled: boolean;
  pausedSegments: string[];
}

type MarketingControlRow = { key: string; value: string };

// Convert persisted settings into the effective policy. This deliberately
// fails closed: lifecycle/follow-up email stays paused until a platform admin
// explicitly enables it. Welcome and OTP/security email do not use this policy.
export function parseMarketingControls(rows: MarketingControlRow[]): MarketingControls {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const globalEnabled = map.get(GLOBAL_ENABLED_KEY) === 'true';

  let pausedSegments: string[] = [];
  const raw = map.get(PAUSED_SEGMENTS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) pausedSegments = parsed.filter((s): s is string => typeof s === 'string');
    } catch {
      // Malformed value: keep all per-segment controls unpaused. The global
      // switch still fails closed independently.
    }
  }

  return { globalEnabled, pausedSegments };
}

// Read the platform-global controls. A missing/malformed master setting means
// PAUSED, so a fresh deployment cannot start automated follow-ups accidentally.
export async function getMarketingControls(): Promise<MarketingControls> {
  const rows = await prisma.appSettings.findMany({
    where: { key: { in: [GLOBAL_ENABLED_KEY, PAUSED_SEGMENTS_KEY] }, organizationId: null },
    select: { key: true, value: true },
  });
  return parseMarketingControls(rows);
}

// Upsert a single global (org-less) app_settings row. Done via findFirst +
// create/update rather than upsert() because Postgres treats NULL organizationId
// as distinct in the @@unique([key, organizationId]) index, so upsert-on-null is
// unreliable. Mirrors the pattern in queue-processor.ts / twitter-monitor.ts.
async function setGlobalSetting(key: string, value: string): Promise<void> {
  const existing = await prisma.appSettings.findFirst({ where: { key, organizationId: null } });
  if (existing) {
    await prisma.appSettings.update({ where: { id: existing.id }, data: { value } });
  } else {
    await prisma.appSettings.create({ data: { key, value, organizationId: null } });
  }
}

// Persist an admin change to the controls and return the resulting state.
export async function setMarketingControls(patch: {
  globalEnabled?: boolean;
  pausedSegments?: string[];
}): Promise<MarketingControls> {
  if (patch.globalEnabled !== undefined) {
    await setGlobalSetting(GLOBAL_ENABLED_KEY, patch.globalEnabled ? 'true' : 'false');
  }
  if (patch.pausedSegments !== undefined) {
    const clean = Array.from(new Set(patch.pausedSegments.filter((s) => typeof s === 'string')));
    await setGlobalSetting(PAUSED_SEGMENTS_KEY, JSON.stringify(clean));
  }
  return getMarketingControls();
}
