// ─── Subscription status — single source of truth (SEC-006) ──────────────────
//
// Pure, dependency-free helpers for "is this org's subscription active, and should
// it be charged for metered actions?". Deliberately imports nothing (no prisma, no
// cycles) so it can be shared by the credit gates (credits.ts + the /api/credits,
// /api/leads, /api/leads/import copies) AND by branding (isPaidPlan) — previously
// four+ divergent copies of this logic.
//
// SEC-006 fix: a PAID plan with NO recorded expiry (subscriptionEndsAt == null) is
// now treated as LAPSED — charge credits, show the platform mark. Previously null
// meant "never charge / always paid", so a self-assigned paid plan (which never set
// an expiry) granted unlimited free usage forever. Every path that assigns a paid
// plan now stamps a real subscriptionEndsAt, so null is only a legacy state (cleaned
// up by scripts/backfill-paid-plan-expiry.ts) — and it correctly reads as lapsed.

export type SubscriptionOrg = {
  plan: string;
  trialEndsAt?: Date | string | null;
  subscriptionEndsAt?: Date | string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Duration a freshly-assigned paid plan runs for, in days. Free has no paid window.
const PLAN_DURATION_DAYS: Record<string, number> = { monthly: 30, yearly: 365 };

export function isPaidPlanName(plan: string): boolean {
  return plan === "monthly" || plan === "yearly";
}

export function planDurationDays(plan: string): number {
  return PLAN_DURATION_DAYS[plan] ?? 0;
}

/**
 * The expiry to stamp when an org is put on `plan` starting at `from`.
 * Paid → from + duration; free → null (no paid window).
 */
export function computeSubscriptionEndsAt(plan: string, from: Date = new Date()): Date | null {
  const days = planDurationDays(plan);
  if (days <= 0) return null;
  return new Date(from.getTime() + days * DAY_MS);
}

/**
 * True when metered actions SHOULD consume credits (the subscription has lapsed):
 *  - free plan: lapsed once the trial window (if any) has passed; no trial → not lapsed.
 *  - paid plan: lapsed once subscriptionEndsAt has passed, OR immediately if no expiry
 *    was ever recorded (SEC-006: null == lapsed).
 */
export function subscriptionEnded(
  org: SubscriptionOrg | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!org) return false;

  if (org.plan === "free") {
    if (org.trialEndsAt) return now > new Date(org.trialEndsAt);
    return false;
  }

  // Paid plan.
  if (org.subscriptionEndsAt) return now > new Date(org.subscriptionEndsAt);
  return true; // paid but no expiry recorded → treat as lapsed
}

/**
 * True when the org is a paying customer right now: a paid plan with a recorded
 * expiry that has not yet passed. Null/expired → false. Drives credit metering
 * (inverse for paid plans) and branding mark prominence.
 */
export function isPaidActive(
  org: SubscriptionOrg | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!org || !isPaidPlanName(org.plan)) return false;
  if (!org.subscriptionEndsAt) return false;
  return now <= new Date(org.subscriptionEndsAt);
}

/** Whole days remaining until `subscriptionEndsAt` (0 when null or already past). */
export function daysLeft(
  subscriptionEndsAt: Date | string | null | undefined,
  now: Date = new Date(),
): number {
  if (!subscriptionEndsAt) return 0;
  const ms = new Date(subscriptionEndsAt).getTime() - now.getTime();
  if (ms <= 0) return 0;
  return Math.ceil(ms / DAY_MS);
}
