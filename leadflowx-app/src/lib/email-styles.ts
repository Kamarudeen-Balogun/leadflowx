export const TEMPLATE_STYLES: Record<string, { name: string; description: string; colors: { header: string; accent: string; bg: string } }> = {
  professional: {
    name: "Professional",
    description: "Clean corporate design with gradient header",
    colors: { header: "linear-gradient(135deg,#3B82F6,#8B5CF6)", accent: "#3B82F6", bg: "#ffffff" },
  },
  minimal: {
    name: "Minimal",
    description: "Simple, text-focused, no distractions",
    colors: { header: "#1f2937", accent: "#1f2937", bg: "#ffffff" },
  },
  bold: {
    name: "Bold",
    description: "High-contrast with strong CTA buttons",
    colors: { header: "linear-gradient(135deg,#F59E0B,#EF4444)", accent: "#EF4444", bg: "#ffffff" },
  },
  elegant: {
    name: "Elegant",
    description: "Dark header with gold accents, premium feel",
    colors: { header: "#1a1a2e", accent: "#D4AF37", bg: "#fafafa" },
  },
  friendly: {
    name: "Friendly",
    description: "Warm colors, rounded elements, approachable tone",
    colors: { header: "linear-gradient(135deg,#10B981,#3B82F6)", accent: "#10B981", bg: "#ffffff" },
  },
};

export function wrapEmailHTML(content: string, style: string): string {
  const template = TEMPLATE_STYLES[style] || TEMPLATE_STYLES.professional;
  const { header, accent, bg } = template.colors;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:${bg};border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:${header};padding:24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td><span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">LeadFlowX</span></td>
                  <td align="right"><span style="color:rgba(255,255,255,0.7);font-size:12px;">Autonomous CRM</span></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">${content}</td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#f8f9fb;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
                Sent via LeadFlowX &middot; <a href="#" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a>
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
