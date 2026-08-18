import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmail, getSegmentEmail } from '@/lib/email-service';
import { getLifecycleEmailOverride } from '@/lib/lifecycle-email';
import { calculateUserMetrics, segmentUser, UserSegment } from '@/lib/user-segmentation';
import { assertCronAuth } from '@/lib/cron-auth';
import {
  canSendMarketingEmail,
  logMarketingEmail,
  getOrCreateUnsubscribeToken,
  unsubscribeUrl,
  getMarketingControls,
} from '@/lib/marketing-email';

// ── Segment Email Automation API ────────────────────────────────────────────────
// This endpoint sends personalized emails to users based on their segment.
// 
// Usage:
// POST /api/cron/send-segment-emails
// Headers: Authorization: Bearer <CRON_SECRET>
// Body: { "segment": "dormant" } | { "all": true } | { "dryRun": true }
// 
// Cron jobs can call this to send targeted emails to specific user segments.

export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    const { segment, dryRun } = body;
    // Cap work per invocation so we stay under the serverless duration limit.
    // A cursor could page across runs; for now we process the oldest-signup
    // eligible users first and let the next scheduled run pick up the rest.
    const limit = Math.min(Number(body.limit) || 200, 500);

    // Admin controls (platform-global). A real off-switch that sits in FRONT of
    // template selection, so a paused segment sends nothing — not even the
    // hardcoded default that a per-variant toggle would still fall through to.
    const controls = await getMarketingControls();
    if (!controls.globalEnabled) {
      return NextResponse.json({
        success: true,
        paused: 'global',
        summary: { processed: 0, sent: 0, skipped: 0, failed: 0 },
        results: [],
      });
    }
    const pausedSegments = new Set(controls.pausedSegments);

    // Only fetch the fields the eligibility + segmentation checks need.
    const users = await prisma.user.findMany({
      where: { emailVerified: true, marketingOptOut: false },
      select: {
        id: true,
        email: true,
        name: true,
        marketingOptOut: true,
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    const results: Array<{
      email: string;
      segment: UserSegment;
      sent: boolean;
      skipped?: string;
      error?: string;
    }> = [];

    for (const user of users) {
      const metrics = await calculateUserMetrics(user.id);
      if (!metrics) continue;

      const userSegment = segmentUser(metrics);

      // Skip if filtering by a specific segment.
      if (segment && segment !== 'all' && userSegment !== segment) continue;

      // Admin paused this segment: send nothing to it (default included).
      if (pausedSegments.has(userSegment)) {
        results.push({ email: user.email, segment: userSegment, sent: false, skipped: 'segment_paused' });
        continue;
      }

      // Prefer an admin-authored variant (rotates per user); fall back to the
      // hardcoded default. Some segments (e.g. active_free_user) get no email.
      const displayName = user.name || 'there';
      const override = await getLifecycleEmailOverride(userSegment, user.id, {
        name: displayName,
        leadsCreated: metrics.leadsCreated,
        daysSinceSignup: metrics.daysSinceSignup,
      });

      let templateId: string | null = null;
      let emailTemplate: { subject: string; html: string; text?: string; useContactEmail?: boolean } | null;

      if (override) {
        templateId = override.templateId;
        emailTemplate = {
          subject: override.subject,
          html: override.html,
          text: override.text,
          useContactEmail: true,
        };
      } else {
        emailTemplate = getSegmentEmail(userSegment, displayName, {
          leadsCreated: metrics.leadsCreated,
          daysSinceSignup: metrics.daysSinceSignup,
          trialEndsAt: metrics.trialEndsAt,
        });
      }

      if (!emailTemplate) {
        results.push({ email: user.email, segment: userSegment, sent: false, skipped: 'no_email_for_segment' });
        continue;
      }

      // Enforce opt-out + cooldown + per-segment repeat guard.
      const eligibility = await canSendMarketingEmail(user, userSegment);
      if (!eligibility.ok) {
        results.push({ email: user.email, segment: userSegment, sent: false, skipped: eligibility.reason });
        continue;
      }

      if (dryRun) {
        results.push({ email: user.email, segment: userSegment, sent: false, skipped: 'dry_run' });
        continue;
      }

      // Every marketing email carries a working unsubscribe path.
      const token = await getOrCreateUnsubscribeToken(user.id);

      const result = await sendEmail({
        to: user.email,
        subject: emailTemplate.subject,
        html: emailTemplate.html,
        text: emailTemplate.text,
        useContactEmail: emailTemplate.useContactEmail,
        listUnsubscribeUrl: unsubscribeUrl(token),
      });

      // Only log a send that actually went out, so a failure doesn't start the
      // cooldown clock and suppress the retry on the next run.
      if (result.success) {
        await logMarketingEmail(user.id, userSegment, emailTemplate.subject, templateId);
      }

      results.push({
        email: user.email,
        segment: userSegment,
        sent: result.success,
        error: result.error,
      });
    }

    const summary = {
      processed: results.length,
      sent: results.filter(r => r.sent).length,
      skipped: results.filter(r => r.skipped).length,
      failed: results.filter(r => !r.sent && !r.skipped).length,
      bySegment: {} as Record<UserSegment, number>,
    };

    for (const result of results) {
      summary.bySegment[result.segment] = (summary.bySegment[result.segment] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      summary,
      results: dryRun ? results : results.map(r => ({ email: r.email, segment: r.segment, sent: r.sent, skipped: r.skipped })),
    });

  } catch (error: any) {
    console.error('[Segment Email API] Error:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      message: error.message 
    }, { status: 500 });
  }
}

// GET endpoint to preview segment distribution
export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const users = await prisma.user.findMany({
      where: { emailVerified: true },
      include: {
        organization: {
          include: {
            leads: true,
            socialAccounts: true,
          },
        },
      },
    });

    const segmentDistribution: Record<UserSegment, Array<{
      email: string;
      name: string | null;
      leadsCreated: number;
      daysSinceSignup: number;
      engagementScore: number;
    }>> = {} as any;

    for (const user of users) {
      if (!user.organization) continue;

      const metrics = await calculateUserMetrics(user.id);
      if (!metrics) continue;

      const userSegment = segmentUser(metrics);

      if (!segmentDistribution[userSegment]) {
        segmentDistribution[userSegment] = [];
      }

      segmentDistribution[userSegment].push({
        email: user.email,
        name: user.name,
        leadsCreated: metrics.leadsCreated,
        daysSinceSignup: metrics.daysSinceSignup,
        engagementScore: metrics.engagementScore,
      });
    }

    // Summary counts
    const summary: Record<UserSegment, number> = {} as any;
    for (const [segment, users] of Object.entries(segmentDistribution)) {
      summary[segment as UserSegment] = users.length;
    }

    return NextResponse.json({
      totalUsers: users.length,
      segmentCounts: summary,
      segments: segmentDistribution,
    });

  } catch (error: any) {
    console.error('[Segment Email API] Error:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      message: error.message 
    }, { status: 500 });
  }
}