"use client";

import { useState, useEffect } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { TEMPLATE_STYLES, wrapEmailHTML } from "@/lib/email-styles";

interface EmailPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: string;
  body: string;
  templateStyle?: string;
}

export function EmailPreviewModal({
  isOpen,
  onClose,
  subject,
  body,
  templateStyle = "professional",
}: EmailPreviewModalProps) {
  const [htmlContent, setHtmlContent] = useState("");

  useEffect(() => {
    if (isOpen) {
      // Use the wrapEmailHTML function from email-styles.ts to generate the full HTML email
      // This ensures the preview matches exactly what recipients will see
      const style = TEMPLATE_STYLES[templateStyle] || TEMPLATE_STYLES.professional;
      const { header, accent, bg } = style.colors;
      
      // Escape HTML in the (untrusted) body BEFORE applying the markdown-ish
      // transforms, so any markup carried in via interpolated lead data — e.g. a
      // lead name like `<img src=x onerror=...>` baked into a draft/sequence
      // email — renders as inert text, not live DOM. The transforms below only
      // add our own fixed tags (<p>/<br>/<strong>/<em>/<code>). (SEC-A03 XSS)
      const escapeHtml = (s: string) =>
        s
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

      // Parse the plain text body and convert to HTML for display
      const parseBodyToHTML = (text: string) => {
        return escapeHtml(text)
          .replace(/\n\n/g, "</p><p>")
          .replace(/\n/g, "<br>")
          .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.*?)\*/g, "<em>$1</em>")
          .replace(/`(.*?)`/g, "<code style='background:#f3f4f6;padding:2px 6px;border-radius:4px;font-family:monospace;'>$1</code>");
      };

      const contentHTML = parseBodyToHTML(body);
      const safeSubject = escapeHtml(subject);

      // Create the full HTML email with table-based layout (for email client compatibility)
      const fullHTML = `<!DOCTYPE html>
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
            <td style="padding:32px;">
              <h2 style="color:#1f2937;margin:0 0 16px;">${safeSubject}</h2>
              ${contentHTML}
            </td>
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

      setHtmlContent(fullHTML);
    }
  }, [isOpen, subject, body, templateStyle]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl mx-4 h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Email Preview</h2>
            <p className="text-xs text-text-secondary">
              Template: {TEMPLATE_STYLES[templateStyle]?.name || "Professional"}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            <span className="material-symbols-outlined text-sm">close</span>
            Close
          </Button>
        </div>

        {/* Preview Container */}
        <div className="flex-1 bg-bg-deep rounded-xl border border-border-subtle overflow-hidden flex flex-col">
          {/* Email Header Info */}
          <div className="p-4 border-b border-border-subtle bg-surface-container/50">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-sm text-text-secondary">email</span>
              <span className="text-xs font-medium text-text-primary">Subject: {subject}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-sm text-text-secondary">account_circle</span>
              <span className="text-xs text-text-secondary">From: Your Email Account</span>
            </div>
          </div>

          {/* Email Body Preview */}
          <div className="flex-1 overflow-auto p-8 bg-[#f4f4f7]">
            <div
              className="mx-auto max-w-[600px] min-h-[400px]"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-border-subtle bg-surface-container/50 text-center">
            <p className="text-xs text-text-secondary">
              This is how your email will appear to recipients
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}