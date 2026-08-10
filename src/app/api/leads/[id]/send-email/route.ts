import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendEmail } from "@/lib/email-sender";
import { wrapEmailHTML } from "@/lib/email-styles";
import { renderTemplate, buildTemplateVars } from "@/lib/email-template";
import { resolveOrgEmailBranding } from "@/lib/email-branding";
import { incrementFreeBrandedSendCount } from "@/lib/trial-branding";
import { consumeCredits } from "@/lib/credits";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const {
    subject,
    htmlBody,
    emailAccountId,
    templateStyle = "professional",
    senderName,
    senderTitle,
    senderCompany,
    customColors: rawCustomColors,
  } = body;

  if (!subject) return NextResponse.json({ error: "subject is required" }, { status: 400 });
  if (!htmlBody) return NextResponse.json({ error: "htmlBody is required" }, { status: 400 });
  if (!emailAccountId) return NextResponse.json({ error: "emailAccountId is required" }, { status: 400 });

  // Verify the email account belongs to this org
  const account = await prisma.emailAccount.findFirst({
    where: { id: emailAccountId, organizationId: auth.organizationId },
  });
  if (!account) return NextResponse.json({ error: "Email account not found" }, { status: 404 });

  // Sending outreach is a WRITE. Once the trial/subscription lapses and the org
  // is out of credits, block it with 402. Admins bypass entirely.
  if (auth.userRole !== "admin") {
    const charge = await consumeCredits(auth.organizationId, "SEND_EMAIL", undefined, `Outreach to ${lead.email}`);
    if (!charge.success) {
      return NextResponse.json(
        {
          error: "Your free trial has ended. Watch an ad to earn credits or upgrade to keep sending emails.",
          reason: "insufficient_credits",
        },
        { status: 402 },
      );
    }
  }

  // Substitute {{token}} placeholders against this lead + sender profile.
  // {{unsubscribeUrl}} is intentionally preserved here and resolved later in
  // email-sender.ts against the real per-recipient URL.
  const vars = buildTemplateVars({
    name: lead.name,
    email: lead.email,
    company: lead.company,
    title: lead.title,
    location: lead.location,
    industry: lead.industry,
    senderName,
    senderTitle,
    senderCompany,
  });
  const renderedSubject = renderTemplate(subject, vars);
  // Body is HTML — escape substituted values so a lead field can't inject markup.
  const renderedBody = renderTemplate(htmlBody, vars, { escapeValues: true });

  // Plan-aware branding, resolved through the single shared source of truth
  // (email-branding.ts) so this direct composer path applies the exact same
  // tier rules, sanitization, and gradient-header handling as the sequence/
  // queued sender. Paid orgs get their name/logo/accent; free/trial get a
  // lifetime demo allowance of N branded sends, then fall back to the platform
  // look. The footer mark is never removed (see src/lib/branding.ts).
  const resolved = await resolveOrgEmailBranding(auth.organizationId, {
    templateStyle,
    customColors: rawCustomColors && typeof rawCustomColors === "object" ? rawCustomColors : null,
    senderCompany,
  });
  const willConsumeFreeSend = resolved.willConsumeFreeSend;

  // Wrap in template if not already full HTML
  let html = renderedBody;
  if (!html.includes("<!DOCTYPE html>") && !html.includes("<body")) {
    html = wrapEmailHTML(html, templateStyle, resolved.branding);
  }

  const result = await sendEmail({
    to: lead.email,
    subject: renderedSubject,
    html,
    accountId: emailAccountId,
    leadId: lead.id,
    organizationId: auth.organizationId,
    senderName,
    senderTitle,
    senderCompany,
    templateStyle,
    // Archive the rendered body (tokens substituted, before branding/tracking
    // wrap) so the inbox thread shows exactly what this one-off send contained.
    recordBody: renderedBody,
  });

  if (result.success) {
    // A non-paid org just spent one of its lifetime branded sends. Only count it
    // when the branding was actually applied (non-paid) and the send went out,
    // so a failed send never burns the allowance.
    if (willConsumeFreeSend) {
      await incrementFreeBrandedSendCount(auth.organizationId);
    }

    // Clear outreach draft after sending
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        outreachSubject: null,
        outreachBody: null,
        outreachConfidence: null,
      },
    });

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      message: `Email sent to ${lead.email}`,
    });
  }

  return NextResponse.json({ success: false, error: result.error }, { status: 400 });
}
