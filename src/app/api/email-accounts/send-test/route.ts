import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings } from "@/lib/settings-cache";
import { TEMPLATE_STYLES } from "@/lib/email-styles";
import { sendEmail } from "@/lib/email-sender";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { accountId, toEmail } = body;

  if (!accountId || !toEmail) {
    return NextResponse.json(
      { error: "accountId and toEmail are required" },
      { status: 400 },
    );
  }

  // Scope the account to the caller's organization so nobody can send through
  // another org's connected mailbox by guessing an id.
  const account = await prisma.emailAccount.findFirst({
    where: { id: accountId, organizationId: auth.organizationId },
  });
  if (!account) {
    return NextResponse.json(
      { error: "Email account not found" },
      { status: 404 },
    );
  }

  // Use the org's saved template style so the test previews real outreach.
  const settings = await getCachedSettings(auth.organizationId);
  const styleKey =
    settings.emailTemplateStyle && settings.emailTemplateStyle in TEMPLATE_STYLES
      ? settings.emailTemplateStyle
      : "professional";

  // Representative sample outreach copy. Passed as inner content — sendEmail
  // wraps it in the chosen template, injects unsubscribe, and (crucially for
  // reply detection) sets a Message-ID + records a SentEmail row so a reply to
  // this test can be matched back and confirm the round-trip works.
  const sampleContent = `
    <p>Hi there,</p>
    <p>This is a test email from <strong>${escapeHtml(account.email)}</strong>. If you're
    reading this, your account is correctly configured and ready to send outreach through
    LeadFlowX.</p>
    <p>This preview uses your <strong>${escapeHtml(TEMPLATE_STYLES[styleKey].name)}</strong>
    template style. Reply to this email to confirm reply detection is working.</p>
  `;

  const result = await sendEmail({
    to: toEmail,
    subject: "LeadFlowX — Test Email",
    html: sampleContent,
    accountId: account.id,
    organizationId: auth.organizationId,
    templateStyle: styleKey,
    isTest: true,
  });

  if (!result.success) {
    return NextResponse.json(
      { success: false, error: result.error },
      { status: 400 },
    );
  }

  // This test exercises the exact production path: the same sendEmail() (with the
  // same Message-ID + SentEmail record) and, on reply, the same
  // processIncomingEmail() matcher. So a successful "send test → reply detected"
  // round trip is proof that live outreach and its replies will work too.
  return NextResponse.json({
    success: true,
    messageId: result.messageId,
    trackingId: result.trackingId,
    message: `Test email sent to ${toEmail}. Reply to it to verify reply detection — it runs the same path as live outreach.`,
  });
}

function escapeHtml(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
