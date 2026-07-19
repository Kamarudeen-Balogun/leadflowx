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
