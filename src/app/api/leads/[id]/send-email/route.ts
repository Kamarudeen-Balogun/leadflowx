import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendEmail } from "@/lib/email-sender";
import { wrapEmailHTML } from "@/lib/email-styles";
import { renderTemplate, buildTemplateVars } from "@/lib/email-template";
import { isPaidPlan } from "@/lib/branding";
import {
  isTrialActive,
  getTrialBrandedSendsRemaining,
  incrementTrialBrandedSendCount,
} from "@/lib/trial-branding";
import { sanitizeUrl, sanitizeHexColor } from "@/lib/sanitize";
import { consumeCredits } from "@/lib/credits";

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

  // Plan-aware branding: paid orgs get their own name, logo, and accent color
  // in the outreach email; free/trial keep the LeadFlowX header. The platform
  // footer mark is subtle on paid and prominent on free — never removed
  // (see src/lib/branding.ts).
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: {
      plan: true,
      subscriptionEndsAt: true,
      trialEndsAt: true,
      name: true,
      brandLogoUrl: true,
      brandColor: true,
    },
  });
  const paid = !!org && isPaidPlan(org);
  // Trial orgs get a taste of custom branding for their first N sends
  // (lifetime); after the cap they fall back to the platform look until they
  // upgrade. Only consume the allowance if the send actually succeeds.
  const trialActive = !!org && isTrialActive(org);
  const trialBrandingAvailable =
    trialActive && (await getTrialBrandedSendsRemaining(auth.organizationId)) > 0;
  const useCustomBranding = paid || trialBrandingAvailable;

  const platformMark = paid ? "subtle" : "prominent";
  // Branded orgs get their own name in the header; others keep LeadFlowX
  // prominent (header default) so the platform stays front-and-center.
  const brandName = useCustomBranding ? senderCompany || org?.name || undefined : undefined;
  // Re-sanitize branding at the email sink (defense in depth). Applied for paid
  // orgs and trial orgs still within their branded-send allowance.
  const brandLogoUrl =
    useCustomBranding && org?.brandLogoUrl ? sanitizeUrl(org.brandLogoUrl) || undefined : undefined;
  const accentColor =
    useCustomBranding && org?.brandColor ? sanitizeHexColor(org.brandColor) || undefined : undefined;

  // Wrap in template if not already full HTML
  let html = renderedBody;
  if (!html.includes("<!DOCTYPE html>") && !html.includes("<body")) {
    html = wrapEmailHTML(html, templateStyle, {
      platformMark,
      brandName,
      logoUrl: brandLogoUrl,
      accentColor,
    });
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
    // A trial org just spent one of its lifetime branded sends. Only count it
    // when the branding was actually applied (trial, not paid) and the send
    // went out, so a failed send never burns the allowance.
    if (trialBrandingAvailable && !paid) {
      await incrementTrialBrandedSendCount(auth.organizationId);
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
