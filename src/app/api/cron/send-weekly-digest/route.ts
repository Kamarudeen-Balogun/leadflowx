import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmail, weeklyDigestEmail, LeadUpdate } from '@/lib/email-service';
import { assertCronAuth } from '@/lib/cron-auth';
import {
  canSendMarketingEmail,
  logMarketingEmail,
  getOrCreateUnsubscribeToken,
  unsubscribeUrl,
  getMarketingControls,
} from '@/lib/marketing-email';

// Weekly per-organization lead-activity digest. Distinct from the segment
// nudges — this is a stats summary of the org's own pipeline for the last 7 days,
// sent to the owner. Scheduled by 058_cron_jobs_authoritative.sql (Mondays 09:00
// UTC). Marketing cooldown/opt-out still apply.

const DIGEST_SEGMENT = 'weekly_digest';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    // Weekly digests are automated lifecycle email and must obey the same
    // platform-wide pause as onboarding, churn, and trial follow-ups.
    const controls = await getMarketingControls();
    if (!controls.globalEnabled) {
      return NextResponse.json({
        success: true,
        paused: 'global',
        summary: { processed: 0, sent: 0, skipped: 0, failed: 0 },
        results: [],
      });
    }

    const body = await request.json().catch(() => ({}));
    const dryRun = !!body.dryRun;
    const since = new Date(Date.now() - WEEK_MS);

    // Owners are the digest recipients. One digest per organization.
    const owners = await prisma.user.findMany({
      where: { emailVerified: true, marketingOptOut: false, role: 'owner' },
      select: { id: true, email: true, name: true, marketingOptOut: true, organizationId: true },
    });

    const results: Array<{ email: string; sent: boolean; skipped?: string; error?: string }> = [];

    for (const owner of owners) {
      const orgId = owner.organizationId;

      // Compute the org's pipeline stats for the last 7 days.
      const [totalLeads, newLeads, highIntent, enriched, contacted, replied] = await Promise.all([
        prisma.lead.count({ where: { organizationId: orgId } }),
        prisma.lead.count({ where: { organizationId: orgId, createdAt: { gte: since } } }),
        prisma.lead.count({
          where: { organizationId: orgId, pipelineStage: { in: ['HIGH_INTENT', 'READY_FOR_HUMAN'] } },
        }),
        prisma.lead.count({ where: { organizationId: orgId, aiResearchData: { not: null } } }),
        prisma.sentEmail.count({ where: { organizationId: orgId, createdAt: { gte: since } } }),
        prisma.emailReply.count({ where: { lead: { organizationId: orgId }, createdAt: { gte: since } } }),
      ]);

      // Nothing happened this week — don't send an empty digest.
      if (newLeads === 0 && contacted === 0 && replied === 0) {
        results.push({ email: owner.email, sent: false, skipped: 'no_activity' });
        continue;
      }

      const eligibility = await canSendMarketingEmail(owner, DIGEST_SEGMENT);
      if (!eligibility.ok) {
        results.push({ email: owner.email, sent: false, skipped: eligibility.reason });
        continue;
      }

      const stats: LeadUpdate = { totalLeads, newLeads, highIntent, enriched, contacted, replied };
      const template = weeklyDigestEmail(owner.name || 'there', stats);

      if (dryRun) {
        results.push({ email: owner.email, sent: false, skipped: 'dry_run' });
        continue;
      }

      const token = await getOrCreateUnsubscribeToken(owner.id);
      const result = await sendEmail({
        to: owner.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
        useContactEmail: template.useContactEmail,
        listUnsubscribeUrl: unsubscribeUrl(token),
      });

      if (result.success) {
        await logMarketingEmail(owner.id, DIGEST_SEGMENT, template.subject);
      }

      results.push({ email: owner.email, sent: result.success, error: result.error });
    }

    return NextResponse.json({
      success: true,
      summary: {
        processed: results.length,
        sent: results.filter(r => r.sent).length,
        skipped: results.filter(r => r.skipped).length,
        failed: results.filter(r => !r.sent && !r.skipped).length,
      },
      results: dryRun ? results : results.map(r => ({ email: r.email, sent: r.sent, skipped: r.skipped })),
    });
  } catch (error: any) {
    console.error('[Weekly Digest] Error:', error);
    return NextResponse.json({ error: 'Internal server error', message: error.message }, { status: 500 });
  }
}
