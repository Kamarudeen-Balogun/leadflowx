export const TEMPLATE_STYLES: Record<string, { name: string; description: string; colors: { header: string; accent: string; bg: string } }> = {
  professional: {
    name: "Professional",
    description: "Clean corporate design with modern gradient header",
    colors: { header: "linear-gradient(135deg,#1e40af,#3b82f6)", accent: "#2563eb", bg: "#ffffff" },
  },
  minimal: {
    name: "Minimal",
    description: "Simple, text-focused, no distractions",
    colors: { header: "#0f172a", accent: "#475569", bg: "#ffffff" },
  },
  bold: {
    name: "Bold",
    description: "High-contrast with strong CTA buttons",
    colors: { header: "linear-gradient(135deg,#b91c1c,#ef4444)", accent: "#dc2626", bg: "#fff7ed" },
  },
  elegant: {
    name: "Elegant",
    description: "Dark header with gold accents, premium feel",
    colors: { header: "#0f0f1a", accent: "#d4af37", bg: "#fafaf9" },
  },
  friendly: {
    name: "Friendly",
    description: "Warm colors, rounded elements, approachable tone",
    colors: { header: "linear-gradient(135deg,#059669,#0284c7)", accent: "#0ea5e9", bg: "#f0fdf4" },
  },
  modern: {
    name: "Modern",
    description: "Sleek dark header with vibrant accent",
    colors: { header: "linear-gradient(135deg,#1e1b4b,#312e81)", accent: "#6366f1", bg: "#ffffff" },
  },
  creative: {
    name: "Creative",
    description: "Vibrant colors with artistic flair",
    colors: { header: "linear-gradient(135deg,#db2777,#7c3aed)", accent: "#8b5cf6", bg: "#fdf4ff" },
  },
  trust: {
    name: "Trust",
    description: "Blue tones for building credibility",
    colors: { header: "linear-gradient(135deg,#0c4a6e,#0284c7)", accent: "#0369a1", bg: "#f0f9ff" },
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

export interface EmailBrandingOptions {
  /** Display name shown in the header (falls back to "LeadFlowX"). */
  brandName?: string;
  /**
   * How the "Sent via LeadFlowX" credit renders in the footer:
   *  - "prominent" (free/trial): normal footer credit
   *  - "subtle" (paid): smaller, lower-contrast — present but understated
   * Never removed, matching the capture-page rule (see src/lib/branding.ts).
   */
  platformMark?: "prominent" | "subtle";
}

export function wrapEmailHTML(content: string, style: string, branding: EmailBrandingOptions = {}): string {
  const template = TEMPLATE_STYLES[style] || TEMPLATE_STYLES.professional;
  const { header, accent, bg } = template.colors;

  const brandName = escapeHtml(branding.brandName || "LeadFlowX");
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
    .lfx-body h1, .lfx-body h2, .lfx-body h3 { color: #111827; line-height: 1.3; margin: 0 0 12px; }
    .lfx-body ul, .lfx-body ol { margin: 0 0 16px; padding-left: 22px; }
    .lfx-body li { margin: 0 0 6px; }
    .lfx-body a { color: ${accent}; text-decoration: underline; }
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
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td><span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">${brandName}</span></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="lfx-body lfx-pad" style="padding:36px 32px;color:#374151;font-size:16px;line-height:1.6;">${content}</td>
          </tr>
          <tr>
            <td class="lfx-header-pad" style="padding:20px 32px;background:#f8f9fb;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:${footerFontSize};line-height:1.5;color:${footerColor};text-align:center;">
                Sent via LeadFlowX &middot; <a href="{{unsubscribeUrl}}" style="color:${footerColor};text-decoration:underline;">Unsubscribe</a> &middot; <a href="https://leadflowx.app/privacy" style="color:${footerColor};text-decoration:underline;">Privacy Policy</a>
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
