import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';

// ─── Admin Analytics API ─────────────────────────────────────────────────────
// Platform-wide analytics for admins: growth, revenue mix, engagement, churn
// signals, and product-usage (from usage_events). All aggregation runs
// server-side over the primary DB. Admin-gated.
//
// GET /api/admin/analytics?days=30

const DAY_MS = 24 * 60 * 60 * 1000;

// Build an ordered list of day buckets [{ date: 'YYYY-MM-DD' }] for the range.
function dayBuckets(days: number): string[] {
  const out: string[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    out.push(new Date(today.getTime() - i * DAY_MS).toISOString().slice(0, 10));
  }
  return out;
}

function toDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const daysParam = Number(request.nextUrl.searchParams.get('days')) || 30;
  const days = Math.min(365, Math.max(7, daysParam));
  const since = new Date(Date.now() - days * DAY_MS);
  const now = new Date();

  const buckets = dayBuckets(days);
  const emptySeries = () => Object.fromEntries(buckets.map((d) => [d, 0])) as Record<string, number>;

  // ── Run independent aggregate queries in parallel. ──
  const [
    totalUsers,
    verifiedUsers,
    optedOutUsers,
    activeUsers30d,
    orgsByPlan,
    trialsActive,
    trialsExpiringSoon,
    totalLeads,
    leadsWon,
    newUsersRows,
    newLeadsRows,
    sentEmailRows,
    marketingBySegment,
    creditConsumption,
    usageByEvent,
    topFeatures,
    usagePageViews,
    recentSignups,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { emailVerified: true } }),
    prisma.user.count({ where: { marketingOptOut: true } }),
    prisma.user.count({ where: { lastLoginAt: { gte: new Date(Date.now() - 30 * DAY_MS) } } }),
    prisma.organization.groupBy({ by: ['plan'], _count: { _all: true } }),
    prisma.organization.count({ where: { trialEndsAt: { gt: now } } }),
    prisma.organization.count({
      where: { trialEndsAt: { gt: now, lt: new Date(Date.now() + 7 * DAY_MS) } },
    }),
    prisma.lead.count(),
    prisma.lead.count({ where: { pipelineStage: 'CLOSED_WON' } }),
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.lead.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.sentEmail.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.marketingEmailLog.groupBy({
      by: ['segment'],
      _count: { _all: true },
      where: { sentAt: { gte: since } },
    }),
    prisma.creditConsumption.groupBy({
      by: ['actionType'],
      _count: { _all: true },
      _sum: { creditsConsumed: true },
      where: { createdAt: { gte: since } },
    }),
    prisma.usageEvent.groupBy({
      by: ['event'],
      _count: { _all: true },
      where: { createdAt: { gte: since } },
    }),
    prisma.usageEvent.groupBy({
      by: ['label'],
      _count: { _all: true },
      where: { event: 'feature_click', createdAt: { gte: since }, label: { not: null } },
      orderBy: { _count: { label: 'desc' } },
      take: 15,
    }),
    prisma.usageEvent.groupBy({
      by: ['path'],
      _count: { _all: true },
      where: { event: 'page_view', createdAt: { gte: since }, path: { not: null } },
      orderBy: { _count: { path: 'desc' } },
      take: 15,
    }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        organization: { select: { name: true, plan: true } },
      },
    }),
  ]);

  // ── Build daily time series. ──
  const signupSeries = emptySeries();
  for (const u of newUsersRows) signupSeries[toDayKey(u.createdAt)] = (signupSeries[toDayKey(u.createdAt)] ?? 0) + 1;

  const leadSeries = emptySeries();
  for (const l of newLeadsRows) leadSeries[toDayKey(l.createdAt)] = (leadSeries[toDayKey(l.createdAt)] ?? 0) + 1;

  const emailSeries = emptySeries();
  for (const e of sentEmailRows) emailSeries[toDayKey(e.createdAt)] = (emailSeries[toDayKey(e.createdAt)] ?? 0) + 1;

  const timeseries = buckets.map((date) => ({
    date,
    signups: signupSeries[date] ?? 0,
    leads: leadSeries[date] ?? 0,
    emails: emailSeries[date] ?? 0,
  }));

  // ── Plan / revenue mix. ──
  const planMix: Record<string, number> = { free: 0, monthly: 0, yearly: 0 };
  for (const row of orgsByPlan) planMix[row.plan] = row._count._all;
  const paidCount = (planMix.monthly ?? 0) + (planMix.yearly ?? 0);
  const totalOrgs = Object.values(planMix).reduce((a, b) => a + b, 0);

  return NextResponse.json({
    rangeDays: days,
    overview: {
      totalUsers,
      verifiedUsers,
      optedOutUsers,
      activeUsers30d,
      totalOrgs,
      paidOrgs: paidCount,
      freeOrgs: planMix.free ?? 0,
      conversionRate: totalOrgs > 0 ? Number(((paidCount / totalOrgs) * 100).toFixed(1)) : 0,
      trialsActive,
      trialsExpiringSoon,
      totalLeads,
      leadsWon,
      newUsersInRange: newUsersRows.length,
      newLeadsInRange: newLeadsRows.length,
      emailsSentInRange: sentEmailRows.length,
    },
    planMix,
    timeseries,
    marketingBySegment: marketingBySegment
      .map((r) => ({ segment: r.segment, count: r._count._all }))
      .sort((a, b) => b.count - a.count),
    creditConsumption: creditConsumption
      .map((r) => ({
        actionType: r.actionType,
        count: r._count._all,
        credits: Number((r._sum.creditsConsumed ?? 0).toFixed(2)),
      }))
      .sort((a, b) => b.credits - a.credits),
    usage: {
      byEvent: usageByEvent.map((r) => ({ event: r.event, count: r._count._all })),
      topFeatures: topFeatures.map((r) => ({ label: r.label, count: r._count._all })),
      topPages: usagePageViews.map((r) => ({ path: r.path, count: r._count._all })),
      hasData: usageByEvent.length > 0,
    },
    recentSignups: recentSignups.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      createdAt: u.createdAt,
      org: u.organization?.name ?? null,
      plan: u.organization?.plan ?? 'free',
    })),
  });
}
