import { prisma } from '@/lib/prisma';

// ── User Segmentation Types ────────────────────────────────────────────────────

export type UserSegment = 
  | 'active_power_user'      // High engagement, paying customer
  | 'active_free_user'       // High engagement, no subscription
  | 'at_risk_churn'          // Was active, now declining usage
  | 'new_onboarding'         // New user, still setting up
  | 'dormant'                // Signed up but never really used
  | 'trial_expired'          // Trial ended, didn't convert
  | 'upgrade_candidate'      // Free user hitting limits
  | 're_engagement'          // Inactive user worth winning back
  | 'high_value_prospect';   // High potential to convert

export interface UserMetrics {
  userId: string;
  email: string;
  name: string | null;
  
  // Time-based metrics
  daysSinceSignup: number;
  daysSinceLastLogin: number;
  daysSinceLastActivity: number;
  
  // Engagement metrics
  totalLogins: number;
  avgLoginsPerWeek: number;
  
  // Feature usage
  leadsCreated: number;
  leadsEnriched: number;
  emailsSent: number;
  sequencesCreated: number;
  automationsCreated: number;
  integrationsConnected: number;
  
  // Subscription status
  hasSubscription: boolean;
  subscriptionPlan: string | null;
  trialEndsAt: Date | null;
  daysUntilTrialEnd: number | null;
  
  // Value indicators
  leadQuality: 'high' | 'medium' | 'low';
  engagementScore: number; // 0-100
  conversionProbability: number; // 0-100
  churnRisk: 'low' | 'medium' | 'high';
  
  // Activity trends
  activityTrend: 'increasing' | 'stable' | 'declining';
  last7DaysActivity: number;
  last30DaysActivity: number;
}

// ── Segmentation Logic ─────────────────────────────────────────────────────────

export function segmentUser(metrics: UserMetrics): UserSegment {
  const {
    daysSinceSignup,
    daysSinceLastLogin,
    hasSubscription,
    engagementScore,
    leadsCreated,
    trialEndsAt,
    daysUntilTrialEnd,
    churnRisk,
    activityTrend,
    integrationsConnected,
  } = metrics;

  // New users in onboarding (first 7 days)
  if (daysSinceSignup <= 7) {
    return 'new_onboarding';
  }

  // Trial about to expire (within 3 days)
  if (trialEndsAt && daysUntilTrialEnd !== null && daysUntilTrialEnd <= 3 && !hasSubscription) {
    return 'trial_expired';
  }

  // Dormant users (signed up but never really used)
  if (daysSinceLastLogin > 14 && leadsCreated === 0) {
    return 'dormant';
  }

  // At-risk churn (was active, now declining)
  if (churnRisk === 'high' && activityTrend === 'declining' && daysSinceLastLogin > 7) {
    return 'at_risk_churn';
  }

  // Re-engagement target (inactive but had some activity)
  if (daysSinceLastLogin > 7 && daysSinceLastLogin <= 30 && leadsCreated > 0) {
    return 're_engagement';
  }

  // Power user (high engagement, paying)
  if (hasSubscription && engagementScore >= 70) {
    return 'active_power_user';
  }

  // Active free user (high engagement, no subscription)
  if (!hasSubscription && engagementScore >= 50 && daysSinceLastLogin <= 3) {
    return 'active_free_user';
  }

  // Upgrade candidate (hitting free limits)
  if (!hasSubscription && (leadsCreated >= 40 || integrationsConnected >= 2)) {
    return 'upgrade_candidate';
  }

  // High value prospect
  if (!hasSubscription && engagementScore >= 40 && leadsCreated >= 10) {
    return 'high_value_prospect';
  }

  // Default to dormant if nothing matches
  if (daysSinceLastLogin > 7) {
    return 'dormant';
  }

  return 'active_free_user';
}

// ── Calculate User Metrics ─────────────────────────────────────────────────────

export async function calculateUserMetrics(userId: string): Promise<UserMetrics | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: {
        include: {
          leads: true,
          socialAccounts: true,
        },
      },
    },
  });

  if (!user || !user.organization) return null;

  const now = new Date();
  const createdAt = new Date(user.createdAt);
  const lastLogin = user.lastLoginAt ? new Date(user.lastLoginAt) : createdAt;

  // Calculate time-based metrics
  const daysSinceSignup = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
  const daysSinceLastLogin = Math.floor((now.getTime() - lastLogin.getTime()) / (1000 * 60 * 60 * 24));

  // Get activity metrics from organization
  const leadsCreated = user.organization.leads?.length || 0;
  const leadsEnriched = user.organization.leads?.filter(l => l.aiResearchData).length || 0;
  const integrationsConnected = user.organization.socialAccounts?.length || 0;

  // Get email accounts count
  const emailAccounts = await prisma.emailAccount.count({
    where: { organizationId: user.organizationId },
  });

  // Subscription info from organization
  const hasSubscription = user.organization.plan !== 'free' && user.organization.plan !== null;
  const trialEndsAt = user.organization.trialEndsAt;
  const daysUntilTrialEnd = trialEndsAt 
    ? Math.floor((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Calculate engagement score (0-100)
  const loginScore = Math.min(daysSinceLastLogin <= 1 ? 30 : daysSinceLastLogin <= 3 ? 20 : daysSinceLastLogin <= 7 ? 10 : 0, 30);
  const leadsScore = Math.min(leadsCreated * 2, 30);
  const enrichmentScore = Math.min(leadsEnriched * 3, 20);
  const integrationScore = Math.min((integrationsConnected + emailAccounts) * 10, 20);
  const engagementScore = loginScore + leadsScore + enrichmentScore + integrationScore;

  // Determine activity trend
  const last7DaysActivity = await getActivityCount(user.organizationId, 7);
  const last30DaysActivity = await getActivityCount(user.organizationId, 30);
  const avgWeeklyActivity = last30DaysActivity / 4;
  const activityTrend = last7DaysActivity > avgWeeklyActivity * 1.2 
    ? 'increasing' 
    : last7DaysActivity < avgWeeklyActivity * 0.8 
      ? 'declining' 
      : 'stable';

  // Calculate churn risk
  const churnRisk = engagementScore < 20 || daysSinceLastLogin > 14 
    ? 'high' 
    : engagementScore < 40 || daysSinceLastLogin > 7 
      ? 'medium' 
      : 'low';

  // Calculate conversion probability
  let conversionProbability = 0;
  if (!hasSubscription) {
    conversionProbability = Math.min(
      (engagementScore * 0.4) + 
      (leadsCreated * 1.5) + 
      ((integrationsConnected + emailAccounts) * 10) +
      (activityTrend === 'increasing' ? 15 : 0),
      100
    );
  }

  // Determine lead quality
  const leadQuality = leadsEnriched > leadsCreated * 0.7 
    ? 'high' 
    : leadsEnriched > leadsCreated * 0.3 
      ? 'medium' 
      : 'low';

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    daysSinceSignup,
    daysSinceLastLogin,
    daysSinceLastActivity: daysSinceLastLogin,
    totalLogins: 1, // Would need session tracking
    avgLoginsPerWeek: 1,
    leadsCreated,
    leadsEnriched,
    emailsSent: 0, // Would need email tracking
    sequencesCreated: 0,
    automationsCreated: 0,
    integrationsConnected: integrationsConnected + emailAccounts,
    hasSubscription,
    subscriptionPlan: user.organization.plan,
    trialEndsAt,
    daysUntilTrialEnd,
    leadQuality,
    engagementScore,
    conversionProbability,
    churnRisk,
    activityTrend,
    last7DaysActivity,
    last30DaysActivity,
  };
}

async function getActivityCount(organizationId: string, days: number): Promise<number> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  
  const leads = await prisma.lead.count({
    where: {
      organizationId,
      createdAt: { gte: since },
    },
  });
  
  return leads;
}

// ── Get All Users for Segmentation ─────────────────────────────────────────────

export async function getUsersBySegment(segment: UserSegment): Promise<UserMetrics[]> {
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

  const metricsList: UserMetrics[] = [];
  
  for (const user of users) {
    if (user.organization) {
      const metrics = await calculateUserMetrics(user.id);
      if (metrics) {
        const userSegment = segmentUser(metrics);
        if (userSegment === segment) {
          metricsList.push(metrics);
        }
      }
    }
  }
  
  return metricsList;
}

// ── Segment Summary for Dashboard ──────────────────────────────────────────────

export interface SegmentSummary {
  segment: UserSegment;
  count: number;
  avgEngagement: number;
  avgConversionProbability: number;
  totalLeads: number;
  totalRevenue: number;
}

export async function getSegmentSummary(): Promise<SegmentSummary[]> {
  const users = await prisma.user.findMany({
    include: {
      organization: {
        include: {
          leads: true,
        },
      },
    },
  });

  const segmentMap = new Map<UserSegment, UserMetrics[]>();
  
  for (const user of users) {
    if (user.organization) {
      const metrics = await calculateUserMetrics(user.id);
      if (metrics) {
        const segment = segmentUser(metrics);
        const existing = segmentMap.get(segment) || [];
        existing.push(metrics);
        segmentMap.set(segment, existing);
      }
    }
  }

  const summaries: SegmentSummary[] = [];
  
  for (const [segment, metricsList] of segmentMap.entries()) {
    summaries.push({
      segment,
      count: metricsList.length,
      avgEngagement: metricsList.reduce((acc, m) => acc + m.engagementScore, 0) / metricsList.length,
      avgConversionProbability: metricsList.reduce((acc, m) => acc + m.conversionProbability, 0) / metricsList.length,
      totalLeads: metricsList.reduce((acc, m) => acc + m.leadsCreated, 0),
      totalRevenue: metricsList.filter(m => m.hasSubscription).length * 29, // Assuming $29/mo
    });
  }

  return summaries.sort((a, b) => b.count - a.count);
}