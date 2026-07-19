/**
 * Trial branded-send cap.
 *
 * Product rule: paid orgs always get their own branding (logo + accent color)
 * on outreach emails. Free orgs never do. Orgs on an ACTIVE trial get a taste:
 * their branding is applied to the first N outreach sends (lifetime), after
 * which their emails fall back to the platform look until they upgrade.
 *
 * The counter lives in AppSettings (key-value, per-org) so this needs no schema
 * change. It is only incremented on a successful branded send, so failed sends
 * don't burn the allowance.
 */

import { prisma } from "@/lib/prisma";

export const TRIAL_BRANDED_SEND_LIMIT = 5;
const COUNTER_KEY = "trialBrandedSendCount";

/** True when the org is on a free plan with a trial window still open. */
export function isTrialActive(org: {
  plan: string;
  trialEndsAt?: Date | null;
}): boolean {
  if (org.plan !== "free") return false;
  if (!org.trialEndsAt) return false;
  return new Date() <= new Date(org.trialEndsAt);
}

/** How many branded sends this trial org has already used. */
export async function getTrialBrandedSendCount(organizationId: string): Promise<number> {
  const row = await prisma.appSettings.findUnique({
    where: { key_organizationId: { key: COUNTER_KEY, organizationId } },
    select: { value: true },
  });
  const n = row ? parseInt(row.value, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Remaining branded sends for a trial org (0 once the cap is reached). */
export async function getTrialBrandedSendsRemaining(organizationId: string): Promise<number> {
  const used = await getTrialBrandedSendCount(organizationId);
  return Math.max(0, TRIAL_BRANDED_SEND_LIMIT - used);
}

/**
 * Record that a trial org just used one branded send. Read-modify-write is fine
 * here: the worst case under concurrency is a trial user squeezing out one or
 * two extra branded sends, which is harmless.
 */
export async function incrementTrialBrandedSendCount(organizationId: string): Promise<void> {
  const current = await getTrialBrandedSendCount(organizationId);
  const next = String(current + 1);
  await prisma.appSettings.upsert({
    where: { key_organizationId: { key: COUNTER_KEY, organizationId } },
    create: { key: COUNTER_KEY, value: next, organizationId },
    update: { value: next },
  });
}
