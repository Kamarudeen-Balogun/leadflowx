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
                 Sent via LeadFlowX &middot; <a href="#" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a> &middot; <a href="https://leadflowx.app/privacy" style="color:#9ca3af;text-decoration:underline;">Privacy Policy</a>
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
