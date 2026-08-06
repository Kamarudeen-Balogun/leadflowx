import { SITE_URL } from "@/lib/site";

// Curated template styles. "professional" is the platform default and leads
// with the LeadFlowX brand blue (#3B82F6). Older saved styles that were removed
// (friendly/modern/creative/trust) fall back to professional automatically via
// the lookup in wrapEmailHTML, so trimming this list never breaks a saved value.
export const TEMPLATE_STYLES: Record<string, { name: string; description: string; colors: { header: string; accent: string; bg: string } }> = {
  professional: {
    name: "Professional",
    description: "Platform default — clean layout with the LeadFlowX brand gradient",
    colors: { header: "linear-gradient(135deg,#2563eb,#3b82f6)", accent: "#3b82f6", bg: "#ffffff" },
  },
  minimal: {
    name: "Minimal",
    description: "Simple, text-focused, no distractions",
    colors: { header: "#0f172a", accent: "#3b82f6", bg: "#ffffff" },
  },
  bold: {
    name: "Bold",
    description: "High-contrast header with a strong call-to-action",
    colors: { header: "linear-gradient(135deg,#b91c1c,#ef4444)", accent: "#dc2626", bg: "#fff7ed" },
  },
  elegant: {
    name: "Elegant",
    description: "Dark header with gold accents, premium feel",
    colors: { header: "#0f0f1a", accent: "#d4af37", bg: "#fafaf9" },
  },
};

/** Escape a value for safe interpolation into email HTML (brand name is user-set). */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// Public origin for email assets (logo). Emails are opened outside the app, so
// the logo must be an absolute URL.
const EMAIL_ASSETS_URL = (process.env.EMAIL_ASSETS_URL || SITE_URL).replace(/\/$/, "");

export interface EmailBrandingOptions {
  /** Display name shown in the header (falls back to "LeadFlowX"). */
  brandName?: string;
  /** Absolute https URL to a logo shown in the header (falls back to the LeadFlowX mark). */
  logoUrl?: string;
  /**
   * How the "Sent via LeadFlowX" credit renders in the footer:
   *  - "prominent" (free/trial): normal footer credit
   *  - "subtle" (paid): smaller, lower-contrast — present but understated
   * Never removed, matching the capture-page rule (see src/lib/branding.ts).
   */
  platformMark?: "prominent" | "subtle";
  /**
   * Paid-only accent color (sanitized hex, e.g. "#7c3aed"). When set, it
   * overrides the chosen style's header + accent so the email carries the
   * business's brand color. Ignored for free/trial (resolved upstream).
   */
  accentColor?: string;
  /**
   * A full custom color set (from a "custom" template). Each field is optional;
   * a provided value overrides the corresponding preset color. `header` may be a
   * hex or a `linear-gradient(...)` string; the rest are hex. Values are
   * validated here (defense in depth) and ignored if malformed. Gating (paid /
   * free allowance) is resolved upstream — if this is present the email is
   * treated as custom-styled.
   */
  customColors?: {
    header?: string;
    accent?: string;
    bg?: string;
    text?: string;
    button?: string;
  };
}

/** True for a 6-digit hex like #7c3aed. */
export function isHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

/**
 * A header may be a hex or a simple `linear-gradient(...)` string. Allow only a
 * conservative gradient shape (angle + hex stops) so a custom value can't inject
 * arbitrary CSS/markup into the inline style attribute.
 *
 * This is the single source of truth for the header allow-list: it is both what
 * the renderer accepts here AND what the save API (email-templates route) uses
 * to validate before persisting, so a stored header can never be one the
 * renderer would reject. Do not fork this regex — import it.
 */
export function isSafeHeader(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (isHex(value)) return true;
  return /^linear-gradient\(\s*-?\d{1,3}deg\s*(,\s*#[0-9a-fA-F]{6}(\s+\d{1,3}%)?){2,4}\s*\)$/.test(value);
}

export function wrapEmailHTML(content: string, style: string, branding: EmailBrandingOptions = {}): string {
  const template = TEMPLATE_STYLES[style] || TEMPLATE_STYLES.professional;
  // A valid custom accent (paid orgs) overrides both the header and link accent.
  const customAccent =
    branding.accentColor && /^#[0-9a-fA-F]{6}$/.test(branding.accentColor)
      ? branding.accentColor
      : null;

  // A full custom color set (a "custom" template) takes precedence over the
  // preset for each field it validly provides. Each value is re-validated here.
  const cc = branding.customColors || {};
  const ccHeader = isSafeHeader(cc.header) ? cc.header : null;
  const ccAccent = isHex(cc.accent) ? cc.accent : null;
  const ccBg = isHex(cc.bg) ? cc.bg : null;
  const ccText = isHex(cc.text) ? cc.text : null;
  const ccButton = isHex(cc.button) ? cc.button : null;

  // Precedence: custom-set color > paid accent override > preset.
  const header = ccHeader || customAccent || template.colors.header;
  const accent = ccAccent || customAccent || template.colors.accent;
  const bg = ccBg || template.colors.bg;
  const textColor = ccText || "#374151";

  const brandName = escapeHtml(branding.brandName || "LeadFlowX");
  const logoUrl = branding.logoUrl && /^https?:\/\//.test(branding.logoUrl)
    ? branding.logoUrl
    : `${EMAIL_ASSETS_URL}/logo.png`;
  const subtle = branding.platformMark === "subtle";
  // Paid: shrink the credit. Free/trial: keep it at the normal size.
  const footerFontSize = subtle ? "10px" : "12px";
  const footerColor = subtle ? "#b7bdc7" : "#9ca3af";

  // Table-based layout for broad email-client support (Outlook, Gmail, Apple
  // Mail). Inline styles only — <style> is stripped by many clients, so the
  // media query below is a progressive enhancement for clients that keep it
  // (most mobile clients do), while the base layout stays readable without it.
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light">
  <title>LeadFlowX</title>
  <style>
    a { color: ${accent}; }
    .lfx-body p { margin: 0 0 16px; }
    .lfx-body p:last-child { margin-bottom: 0; }
    .lfx-body h1, .lfx-body h2, .lfx-body h3 { color: ${textColor}; line-height: 1.3; margin: 0 0 12px; }
    .lfx-body ul, .lfx-body ol { margin: 0 0 16px; padding-left: 22px; }
    .lfx-body li { margin: 0 0 6px; }
    .lfx-body a { color: ${accent}; text-decoration: underline; }
    /* CTA buttons authored in the body (class "lfx-btn") pick up the custom
       button color; falls back to the accent when none is set. */
    .lfx-body .lfx-btn, .lfx-body a.lfx-btn { background: ${ccButton || accent} !important; color: #ffffff !important; text-decoration: none !important; }
    @media only screen and (max-width: 600px) {
      .lfx-container { width: 100% !important; border-radius: 0 !important; }
      .lfx-pad { padding: 24px 20px !important; }
      .lfx-header-pad { padding: 20px 20px !important; }
      .lfx-brand-tag { display: none !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f4f4f7;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" class="lfx-container" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:${bg};border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,0.08);">
          <tr>
            <td class="lfx-header-pad" style="background:${header};padding:26px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right:16px;vertical-align:middle;"><img src="${logoUrl}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;max-width:56px;border:0;border-radius:10px;object-fit:contain;" /></td>
                  <td style="vertical-align:middle;"><span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">${brandName}</span></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="lfx-body lfx-pad" style="padding:36px 32px;color:${textColor};font-size:16px;line-height:1.6;">${content}</td>
          </tr>
          <tr>
            <td class="lfx-header-pad" style="padding:20px 32px;background:#f8f9fb;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:${footerFontSize};line-height:1.5;color:${footerColor};text-align:center;">
                Sent via LeadFlowX &middot; <a href="{{unsubscribeUrl}}" style="color:${footerColor};text-decoration:underline;">Unsubscribe</a> &middot; <a href="${SITE_URL}/privacy" style="color:${footerColor};text-decoration:underline;">Privacy Policy</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
