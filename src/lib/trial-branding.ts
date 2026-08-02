/**
 * Custom-styled / branded send allowance for non-paying orgs.
 *
 * Product rule:
 *  - PAID orgs (monthly/yearly, active) always get the full branded experience:
 *    their logo, brand color, and any custom template style on every outreach
 *    send — unlimited.
 *  - NON-PAID orgs (free plan, whether or not a trial window is open) get a
 *    full-potential DEMO: the first N sends that use a custom style and/or the
 *    org logo render with that branding, so they see exactly what a paid plan
 *    looks like. After the cap their emails fall back to the platform look until
 *    they subscribe.
 *
 * The cap is a lifetime, per-org count of *branded/custom-styled sends*. It
 * lives in AppSettings (key-value, per-org) so it needs no schema change and,
 * critically, is independent of the EmailTemplate rows: deleting and recreating
 * a template can NEVER reset the allowance. It is only incremented on a
 * successful branded send, so failed sends don't burn the allowance.
 *
 * The counter key is unchanged from the original trial-branding implementation
 * so orgs that already consumed some of their allowance keep that history.
 */

import { prisma } from "@/lib/prisma";

// Lifetime demo allowance for non-paid orgs.
export const TRIAL_BRANDED_SEND_LIMIT = 5;
/** Alias with the clearer current name; same value. */
export const FREE_CUSTOM_STYLED_SEND_LIMIT = TRIAL_BRANDED_SEND_LIMIT;
const COUNTER_KEY = "trialBrandedSendCount";

/**
 * True when the org is on a free plan with a trial window still open. Retained
 * for callers that specifically care about the trial window; the branded-send
 * allowance itself no longer requires an open trial (see getFreeBrandedSendsRemaining).
 */
export function isTrialActive(org: {
  plan: string;
  trialEndsAt?: Date | null;
}): boolean {
  if (org.plan !== "free") return false;
  if (!org.trialEndsAt) return false;
  return new Date() <= new Date(org.trialEndsAt);
}

/** How many branded/custom-styled sends this org has already used. */
export async function getTrialBrandedSendCount(organizationId: string): Promise<number> {
  const row = await prisma.appSettings.findUnique({
    where: { key_organizationId: { key: COUNTER_KEY, organizationId } },
    select: { value: true },
  });
  const n = row ? parseInt(row.value, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Remaining branded/custom-styled demo sends for a non-paid org (0 at the cap). */
export async function getTrialBrandedSendsRemaining(organizationId: string): Promise<number> {
  const used = await getTrialBrandedSendCount(organizationId);
  return Math.max(0, TRIAL_BRANDED_SEND_LIMIT - used);
}

/**
 * Record that a non-paid org just used one branded/custom-styled send.
 * Read-modify-write is fine here: the worst case under concurrency is squeezing
 * out one or two extra branded sends, which is harmless.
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

// ── Clearer aliases used by the custom-style feature ────────────────────────
// These name the same lifetime allowance in the language of the current
// feature (custom template styles + logo). They exist so newer call sites read
// naturally; they delegate to the functions above and share the same counter.

/** Remaining custom-styled/branded demo sends for a non-paid org. */
export const getFreeBrandedSendsRemaining = getTrialBrandedSendsRemaining;
/** Increment the non-paid org's used custom-styled/branded send count. */
export const incrementFreeBrandedSendCount = incrementTrialBrandedSendCount;
/** Used count so far, for meters/UI. */
export const getFreeBrandedSendCount = getTrialBrandedSendCount;
