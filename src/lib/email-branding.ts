import { prisma } from "@/lib/prisma";
import { isPaidPlan } from "@/lib/branding";
import { sanitizeUrl, sanitizeHexColor } from "@/lib/sanitize";
import { getFreeBrandedSendsRemaining } from "@/lib/trial-branding";
import type { EmailBrandingOptions } from "@/lib/email-styles";

// Single source of truth for "how should this org's outgoing email be branded?".
// Both the direct outreach route and the low-level sequence/queued sender resolve
// branding through here so the tier rules (paid = unlimited; free = a lifetime
// demo of N custom-styled sends) are applied identically everywhere.

const HEX6 = /^#[0-9a-fA-F]{6}$/;
function hex(v: unknown): string | undefined {
  const s = sanitizeHexColor(typeof v === "string" ? v : "");
  return HEX6.test(s) ? s : undefined;
}

export interface ResolvedEmailBranding {
  /** Ready to spread into wrapEmailHTML's third argument. */
  branding: EmailBrandingOptions;
  /** Org is on an active paid plan (unlimited branding). */
  paid: boolean;
  /** The send would carry org branding (custom colors / logo / brand color). */
  wantsBranding: boolean;
  /** Branding is actually applied (paid, or free within allowance). */
  useCustomBranding: boolean;
  /** After a successful send, burn one free-allowance unit (non-paid only). */
  willConsumeFreeSend: boolean;
}

export interface ResolveBrandingOpts {
  templateStyle?: string;
  /** Explicit custom color set (from the composing UI). When absent and the
   *  style is "custom", we fall back to the org's default template's colors. */
  customColors?: {
    header?: string | null;
    accent?: string | null;
    bg?: string | null;
    text?: string | null;
    button?: string | null;
  } | null;
  /** Preferred header name; falls back to the org name. */
  senderCompany?: string;
}

/**
 * Resolve branding for a send. Reads the org's plan + branding fields and, when
 * the style is "custom" with no explicit colors, the org's default template's
 * saved color set. Never throws — on any lookup failure it degrades to the
 * platform look (no branding), which is always safe to send.
 */
export async function resolveOrgEmailBranding(
  organizationId: string | undefined | null,
  opts: ResolveBrandingOpts = {},
): Promise<ResolvedEmailBranding> {
  const platform: ResolvedEmailBranding = {
    branding: { platformMark: "prominent" },
    paid: false,
    wantsBranding: false,
    useCustomBranding: false,
    willConsumeFreeSend: false,
  };
  if (!organizationId) return platform;

  try {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        plan: true,
        subscriptionEndsAt: true,
        name: true,
        brandLogoUrl: true,
        brandColor: true,
      },
    });
    if (!org) return platform;

    const paid = isPaidPlan(org);

    // Resolve the custom color set: explicit > org default template (when the
    // chosen style is "custom") > none.
    let cc = opts.customColors || null;
    if (opts.templateStyle === "custom" && !cc) {
      const def = await prisma.emailTemplate.findFirst({
        where: { organizationId, isDefault: true, style: "custom" },
        select: {
          customHeader: true,
          customAccent: true,
          customBg: true,
          customText: true,
          customButton: true,
        },
      });
      if (def) {
        cc = {
          header: def.customHeader,
          accent: def.customAccent,
          bg: def.customBg,
          text: def.customText,
          button: def.customButton,
        };
      }
    }

    const customColors = {
      // header may be a gradient; wrapEmailHTML re-validates. Pass through the
      // raw string and let the renderer's allow-list decide.
      header: typeof cc?.header === "string" ? cc.header : undefined,
      accent: hex(cc?.accent),
      bg: hex(cc?.bg),
      text: hex(cc?.text),
      button: hex(cc?.button),
    };
    const hasCustomColors = Object.values(customColors).some(Boolean);

    const logoUrl = org.brandLogoUrl ? sanitizeUrl(org.brandLogoUrl) || undefined : undefined;
    const accentColor = org.brandColor ? sanitizeHexColor(org.brandColor) || undefined : undefined;

    const wantsBranding =
      opts.templateStyle === "custom" || hasCustomColors || !!logoUrl || !!accentColor;

    if (!wantsBranding) {
      return { ...platform, paid, branding: { platformMark: paid ? "subtle" : "prominent" } };
    }

    const remaining = paid ? Infinity : await getFreeBrandedSendsRemaining(organizationId);
    const useCustomBranding = paid || remaining > 0;
    const willConsumeFreeSend = useCustomBranding && !paid;

    const branding: EmailBrandingOptions = {
      platformMark: paid ? "subtle" : "prominent",
    };
    if (useCustomBranding) {
      branding.brandName = opts.senderCompany || org.name || undefined;
      branding.logoUrl = logoUrl;
      branding.accentColor = accentColor;
      if (hasCustomColors) branding.customColors = customColors;
    }

    return { branding, paid, wantsBranding, useCustomBranding, willConsumeFreeSend };
  } catch {
    // Any failure resolving branding must not block the send.
    return platform;
  }
}
