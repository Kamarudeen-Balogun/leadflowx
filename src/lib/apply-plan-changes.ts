import { prisma } from "./prisma";
import { getPlanLimits } from "./plan-limits";
import { computeSubscriptionEndsAt } from "./subscription-status";

// ─── Scheduled plan-switch application (SEC-006) ─────────────────────────────
//
// When an owner with paid runway chooses "let my current plan finish first", we
// store the requested plan in Organization.pendingPlan and leave the current
// plan live until subscriptionEndsAt. This module flips those pending switches
// once the window has passed — invoked hourly by the apply-plan-changes cron.
//
// The DB access is injected (PlanChangeDb) so the logic is unit-testable without
// a database: the route passes the real prisma-backed implementation; tests pass
// a fake that records the writes.

/** An org whose scheduled switch may be due. */
export interface DuePlanOrg {
  id: string;
  pendingPlan: string | null;
  accountType: string;
}

/** The write applied when a scheduled switch fires. */
export interface AppliedPlanUpdate {
  plan: string;
  maxLeads: number;
  maxEmailAccounts: number;
  maxSubAccounts: number;
  subscriptionEndsAt: Date | null;
  pendingPlan: null;
}

/** Injectable DB seam so applyDuePlanChanges can run against a fake in tests. */
export interface PlanChangeDb {
  findDue(now: Date): Promise<DuePlanOrg[]>;
  apply(id: string, data: AppliedPlanUpdate): Promise<unknown>;
}

/** Real implementation, backed by Prisma. */
const prismaDb: PlanChangeDb = {
  findDue(now: Date) {
    return prisma.organization.findMany({
      // A scheduled switch is only ever created when the org has runway (a future
      // subscriptionEndsAt), so `lte: now` (which excludes NULL) is exactly the
      // set whose window has now closed.
      where: {
        pendingPlan: { not: null },
        subscriptionEndsAt: { lte: now },
      },
      select: { id: true, pendingPlan: true, accountType: true },
    });
  },
  apply(id: string, data: AppliedPlanUpdate) {
    return prisma.organization.update({ where: { id }, data });
  },
};

/**
 * Apply every pending plan switch whose subscription window has closed. For each
 * due org: set plan = pendingPlan, recompute limits, stamp a fresh window (or null
 * for free), and clear pendingPlan. Returns the ids that were switched.
 */
export async function applyDuePlanChanges(
  db: PlanChangeDb = prismaDb,
  now: Date = new Date(),
): Promise<{ applied: number; orgIds: string[] }> {
  const due = await db.findDue(now);
  const orgIds: string[] = [];

  for (const org of due) {
    // Defensive: a row with no pendingPlan shouldn't be returned, but never write
    // a null plan if one slips through.
    if (!org.pendingPlan) continue;

    const pendingPlan = org.pendingPlan;
    const limits = getPlanLimits(pendingPlan, org.accountType);
    const subscriptionEndsAt =
      pendingPlan === "free" ? null : computeSubscriptionEndsAt(pendingPlan, now);

    await db.apply(org.id, {
      plan: pendingPlan,
      maxLeads: limits.maxLeads,
      maxEmailAccounts: limits.maxEmailAccounts,
      maxSubAccounts: limits.maxSubAccounts,
      subscriptionEndsAt,
      pendingPlan: null,
    });
    orgIds.push(org.id);
  }

  return { applied: orgIds.length, orgIds };
}
