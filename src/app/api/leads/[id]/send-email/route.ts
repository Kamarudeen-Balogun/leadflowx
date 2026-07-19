import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendEmail } from "@/lib/email-sender";
import { wrapEmailHTML } from "@/lib/email-styles";
import { renderTemplate, buildTemplateVars } from "@/lib/email-template";
import { isPaidPlan } from "@/lib/branding";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const { subject, htmlBody, emailAccountId, templateStyle = "professional", senderName, senderTitle, senderCompany } = body;

  if (!subject) return NextResponse.json({ error: "subject is required" }, { status: 400 });
  if (!htmlBody) return NextResponse.json({ error: "htmlBody is required" }, { status: 400 });
  if (!emailAccountId) return NextResponse.json({ error: "emailAccountId is required" }, { status: 400 });

  // Verify the email account belongs to this org
  const account = await prisma.emailAccount.findFirst({
    where: { id: emailAccountId, organizationId: auth.organizationId },
  });
  if (!account) return NextResponse.json({ error: "Email account not found" }, { status: 404 });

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

  // Plan-aware footer: paid orgs get a subtle platform mark, free/trial keep
  // the standard credit. Never removed (see src/lib/branding.ts).
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { plan: true, subscriptionEndsAt: true, name: true },
  });
  const paid = !!org && isPaidPlan(org);
  const platformMark = paid ? "subtle" : "prominent";
  // Paid orgs get their own name in the header; free/trial keep LeadFlowX
  // prominent (header default) so the platform stays front-and-center.
  const brandName = paid ? senderCompany || org?.name || undefined : undefined;

  // Wrap in template if not already full HTML
  let html = renderedBody;
  if (!html.includes("<!DOCTYPE html>") && !html.includes("<body")) {
    html = wrapEmailHTML(html, templateStyle, { platformMark, brandName });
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
  });

  if (result.success) {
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
