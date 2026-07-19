/**
 * Branding & plan-gating for public-facing surfaces.
 *
 * The product rule ("shrink, never remove"): the "Powered by LeadFlowX" mark is
 * ALWAYS present on public capture pages and email footers. It is prominent on
 * free/trial plans and shrinks to a subtle credit on paid plans — but it is
 * never removed. This keeps the viral loop intact while giving paid customers
 * their own brand front-and-center.
 *
 * This module is the single source of truth for that decision so the capture
 * page, QR landing, embed widget, and email footer all behave consistently.
 */

import { sanitizeHexColor, sanitizePlainText, sanitizeUrl } from "@/lib/sanitize";

export const PLATFORM_NAME = "LeadFlowX";
export const DEFAULT_BRAND_COLOR = "#3B82F6";

/** The subset of Organization fields branding logic needs. */
export interface OrgBrandingRecord {
  plan: string;
  trialEndsAt: Date | null;
  subscriptionEndsAt: Date | null;
  brandLogoUrl: string | null;
  brandColor: string | null;
  brandHeadline: string | null;
  brandSubtext: string | null;
  brandButtonLabel: string | null;
  name: string;
  description: string | null;
}

/**
 * True when the org is on an active paid subscription (monthly/yearly and not
 * lapsed). Free and trial orgs — and paid orgs whose subscription has ended —
 * are treated as unpaid. Mirrors the intent of checkSubscriptionEnded() in the
 * leads routes, but answers "is this a paying customer right now?".
 */
export function isPaidPlan(org: {
  plan: string;
  subscriptionEndsAt?: Date | null;
}): boolean {
  if (org.plan !== "monthly" && org.plan !== "yearly") return false;
  if (org.subscriptionEndsAt) {
    return new Date() <= new Date(org.subscriptionEndsAt);
  }
  return true;
}

export interface ResolvedBranding {
  /** Business display name (falls back to org name). */
  name: string;
  headline: string;
  subtext: string;
  buttonLabel: string;
  /** Sanitized accent color, always a valid hex. */
  color: string;
  /** Sanitized https logo URL, or null. */
  logoUrl: string | null;
  /** Whether this org is a paying customer (drives mark prominence). */
  paid: boolean;
  /**
   * How the platform mark should render:
   *  - "prominent" (free/trial): visible "Powered by LeadFlowX" footer credit
   *  - "subtle" (paid): small, low-contrast credit — present but understated
   * The mark is never fully hidden.
   */
  platformMark: "prominent" | "subtle";
}

/**
 * Resolve an org's raw branding record into safe, display-ready values.
 * Every user-controlled string is re-sanitized here (defense in depth) even
 * though it is sanitized on save, so a stale/imported row can never inject.
 */
export function resolveBranding(org: OrgBrandingRecord): ResolvedBranding {
  const paid = isPaidPlan(org);
  const name = sanitizePlainText(org.name) || PLATFORM_NAME;

  return {
    name,
    headline: sanitizePlainText(org.brandHeadline || "") || `Get in touch with ${name}`,
    subtext:
      sanitizePlainText(org.brandSubtext || "") ||
      sanitizePlainText(org.description || "") ||
      "Leave your details and we'll get back to you shortly.",
    buttonLabel: sanitizePlainText(org.brandButtonLabel || "") || "Submit",
    color: sanitizeHexColor(org.brandColor || "") || DEFAULT_BRAND_COLOR,
    logoUrl: org.brandLogoUrl ? sanitizeUrl(org.brandLogoUrl) || null : null,
    paid,
    platformMark: paid ? "subtle" : "prominent",
  };
}

/** Prisma `select` for the fields resolveBranding needs. */
export const BRANDING_SELECT = {
  plan: true,
  trialEndsAt: true,
  subscriptionEndsAt: true,
  brandLogoUrl: true,
  brandColor: true,
  brandHeadline: true,
  brandSubtext: true,
  brandButtonLabel: true,
  name: true,
  description: true,
} as const;
