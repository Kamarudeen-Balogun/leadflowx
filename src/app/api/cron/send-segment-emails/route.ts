import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmail, getSegmentEmail } from '@/lib/email-service';
import { calculateUserMetrics, segmentUser, UserSegment } from '@/lib/user-segmentation';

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
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { segment, all, dryRun } = body;

    // Get all verified users
    const users = await prisma.user.findMany({
      where: {
        emailVerified: true,
      },
      include: {
        organization: {
          include: {
            leads: true,
            socialAccounts: true,
          },
        },
      },
    });

    const results: Array<{
      email: string;
      segment: UserSegment;
      sent: boolean;
      error?: string;
    }> = [];

    for (const user of users) {
      if (!user.organization) continue;

      // Calculate user metrics
      const metrics = await calculateUserMetrics(user.id);
      if (!metrics) continue;

      // Determine user segment
      const userSegment = segmentUser(metrics);

      // Skip if filtering by specific segment
      if (segment && userSegment !== segment) continue;

      // Get personalized email for this segment
      const emailTemplate = getSegmentEmail(userSegment, user.name || 'there', {
        leadsCreated: metrics.leadsCreated,
        daysSinceSignup: metrics.daysSinceSignup,
        trialEndsAt: metrics.trialEndsAt,
      });

      if (dryRun) {
        // Just log what would be sent
        results.push({
          email: user.email,
          segment: userSegment,
          sent: false,
          error: 'Dry run - email not sent',
        });
        continue;
      }

      // Send the email
      const result = await sendEmail({
        to: user.email,
        subject: emailTemplate.subject,
        html: emailTemplate.html,
        text: emailTemplate.text,
      });

      results.push({
        email: user.email,
        segment: userSegment,
        sent: result.success,
        error: result.error,
      });

      // Add small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Summary statistics
    const summary = {
      total: results.length,
      sent: results.filter(r => r.sent).length,
      failed: results.filter(r => !r.sent).length,
      bySegment: {} as Record<UserSegment, number>,
    };

    for (const result of results) {
      summary.bySegment[result.segment] = (summary.bySegment[result.segment] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      summary,
      results: dryRun ? results : results.map(r => ({ email: r.email, segment: r.segment, sent: r.sent })),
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
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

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