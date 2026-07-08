import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendEmail } from "@/lib/email-sender";
import { wrapEmailHTML } from "@/lib/email-styles";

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

  // Wrap in template if not already full HTML
  let html = htmlBody;
  if (!html.includes("<!DOCTYPE html>") && !html.includes("<body")) {
    html = wrapEmailHTML(html, templateStyle);
  }

  const result = await sendEmail({
    to: lead.email,
    subject,
    html,
    accountId: emailAccountId,
    leadId: lead.id,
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
