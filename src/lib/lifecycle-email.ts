// ─── Lifecycle Email Override Layer ──────────────────────────────────────────
//
// Admin-editable lifecycle/marketing emails with rotating variants. When a
// segment has one or more active rows in `lifecycle_email_templates`, the sender
// uses those instead of the hardcoded content in src/lib/email-service.ts.
//
// Rotation goal (per the product requirement): a user should not receive the
// same copy every time. We pick, among active variants for the segment, the one
// the user has received least recently (never-sent variants first), breaking
// ties by configured `weight` with a random nudge. If no active variant exists,
// the caller falls back to the hardcoded default.

import { prisma } from '@/lib/prisma';
import { renderTemplate } from '@/lib/email-template';
import { wrapLifecycleEmail } from '@/lib/email-service';

export interface LifecycleEmailContent {
  templateId: string;
  subject: string;
  html: string;
  text: string;
}

export interface LifecycleVars {
  name: string;
  leadsCreated: number;
  daysSinceSignup: number;
}

// Strip HTML to a plain-text fallback for the `text` part of the email.
function toPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Select and render an admin-authored lifecycle email for a segment, rotating
 * variants so the given user doesn't repeat one they recently received.
 * Returns null when no active variant exists (caller uses the hardcoded default).
 */
export async function getLifecycleEmailOverride(
  segment: string,
  userId: string,
  vars: LifecycleVars,
): Promise<LifecycleEmailContent | null> {
  const variants = await prisma.lifecycleEmailTemplate.findMany({
    where: { segment, isActive: true },
    select: { id: true, subject: true, body: true, weight: true },
  });
  if (variants.length === 0) return null;

  let chosen = variants[0];

  if (variants.length > 1) {
    // When was each variant last sent to THIS user? Never-sent sorts first.
    const logs = await prisma.marketingEmailLog.findMany({
      where: { userId, templateId: { in: variants.map((v) => v.id) } },
      orderBy: { sentAt: 'desc' },
      select: { templateId: true, sentAt: true },
    });
    const lastSent = new Map<string, number>();
    for (const log of logs) {
      if (log.templateId && !lastSent.has(log.templateId)) {
        lastSent.set(log.templateId, log.sentAt.getTime());
      }
    }

    // Candidates = variants least-recently-sent (never-sent = -Infinity time).
    const withTime = variants.map((v) => ({
      variant: v,
      last: lastSent.get(v.id) ?? -Infinity,
    }));
    const minLast = Math.min(...withTime.map((w) => w.last));
    const candidates = withTime.filter((w) => w.last === minLast).map((w) => w.variant);

    // Weighted random among the least-recently-sent candidates.
    const totalWeight = candidates.reduce((sum, v) => sum + Math.max(1, v.weight), 0);
    let roll = Math.random() * totalWeight;
    chosen = candidates[0];
    for (const v of candidates) {
      roll -= Math.max(1, v.weight);
      if (roll <= 0) {
        chosen = v;
        break;
      }
    }
  }

  const tokenVars = {
    name: vars.name,
    leadsCreated: String(vars.leadsCreated),
    daysSinceSignup: String(vars.daysSinceSignup),
  };

  const subject = renderTemplate(chosen.subject, tokenVars);
  const renderedBody = renderTemplate(chosen.body, tokenVars, { escapeValues: true });
  const html = wrapLifecycleEmail(renderedBody, subject);

  return {
    templateId: chosen.id,
    subject,
    html,
    text: toPlainText(renderedBody),
  };
}
