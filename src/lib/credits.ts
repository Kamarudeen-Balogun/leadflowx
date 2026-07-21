import { prisma } from "./prisma";

/**
 * Canonical server-side credit consumption.
 *
 * Credits are only consumed once a subscription has lapsed (free plan past trial,
 * or a paid plan past its end date) — active subscribers pay nothing. This mirrors
 * the logic in /api/credits and /api/leads; new features should import from here
 * rather than re-implementing it.
 */

// Per-action credit costs. Keep in sync with the display map on the subscription page.
export const CREDIT_COSTS = {
  CREATE_LEAD: 1,
  IMPORT_LEADS: 10,
  SEND_EMAIL: 2,
  SEND_SEQUENCE: 3,
  SCHEDULE_MEETING: 3, // Book a meeting/call with a lead from inside the app
} as const;

export type CreditAction = keyof typeof CREDIT_COSTS;

export async function checkSubscriptionEnded(organizationId: string): Promise<boolean> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { plan: true, trialEndsAt: true, subscriptionEndsAt: true },
  });
  if (!organization) return false;

  if (organization.plan === "free") {
    if (organization.trialEndsAt) return new Date() > new Date(organization.trialEndsAt);
    return false;
  }
  if (organization.subscriptionEndsAt) return new Date() > new Date(organization.subscriptionEndsAt);
  return false;
}

export interface ConsumeResult {
  success: boolean;
  creditsConsumed: number;
  message?: string;
  required?: number;
  available?: number;
}

/**
 * Consume `cost` credits for `actionType`. When the subscription is active this is
 * a no-op success. Admins should be short-circuited by the caller before this.
 */
export async function consumeCredits(
  organizationId: string,
  actionType: string,
  cost?: number,
  details?: string,
): Promise<ConsumeResult> {
  // Resolve the cost: explicit value wins, otherwise fall back to the action map.
  const resolvedCost =
    typeof cost === "number"
      ? cost
      : CREDIT_COSTS[actionType as keyof typeof CREDIT_COSTS] ?? 0;

  const ended = await checkSubscriptionEnded(organizationId);
  if (!ended) {
    return { success: true, creditsConsumed: 0, message: "Subscription active" };
  }

  const credit = await prisma.credit.findFirst({ where: { organizationId } });
  if (!credit || credit.credits < resolvedCost) {
    return {
      success: false,
      creditsConsumed: 0,
      message: "Insufficient credits",
      required: resolvedCost,
      available: credit?.credits ?? 0,
    };
  }

  await prisma.credit.update({
    where: { id: credit.id },
    data: { credits: { decrement: resolvedCost } },
  });
  await prisma.creditConsumption.create({
    data: { organizationId, creditId: credit.id, actionType, creditsConsumed: resolvedCost, details: details || null },
  });

  return { success: true, creditsConsumed: resolvedCost };
}
