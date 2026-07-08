import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import nodemailer from "nodemailer";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { accountId, toEmail } = body;

  if (!accountId || !toEmail) {
    return NextResponse.json(
      { error: "accountId and toEmail are required" },
      { status: 400 },
    );
  }

  const account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  if (!account) {
    return NextResponse.json(
      { error: "Email account not found" },
      { status: 404 },
    );
  }

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px 32px;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">LeadFlowX</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h2 style="margin:0 0 12px;font-size:18px;color:#111827;">Test Email Successful ✓</h2>
              <p style="margin:0 0 8px;font-size:14px;color:#374151;line-height:1.6;">
                This confirms that your email account <strong>${account.email}</strong> is correctly configured and can send emails through LeadFlowX.
              </p>
              <p style="margin:0;font-size:13px;color:#6b7280;">
                Sent at: ${new Date().toISOString()}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    let messageId: string | undefined;

    // Use Gmail API if account has OAuth tokens
    if (account.oauthRefreshToken) {
      const { sendViaGmailApi } = await import('@/lib/gmail-oauth');
      const result = await sendViaGmailApi(
        account.id,
        toEmail,
        "LeadFlowX — Test Email",
        html,
        account.email,
      );

      if (!result.success) {
        return NextResponse.json(
          { success: false, error: result.error },
          { status: 400 },
        );
      }

      messageId = result.messageId;
    } else if (account.smtpPass) {
      // Use SMTP
      const password = decrypt(account.smtpPass).replace(/\s+/g, "");

      const transporter = nodemailer.createTransport({
        host: account.smtpHost!,
        port: account.smtpPort!,
        secure: account.smtpPort === 465,
        auth: {
          user: account.smtpUser || account.email,
          pass: password,
        },
      });

      const info = await transporter.sendMail({
        from: `"${account.email}" <${account.email}>`,
        to: toEmail,
        subject: "LeadFlowX - Test Email",
        html,
      });

      messageId = info.messageId;
    } else {
      return NextResponse.json(
        { error: "Email account has no sending method configured (no SMTP or OAuth)" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      messageId,
      message: `Test email sent to ${toEmail}`,
    });
  } catch (error: any) {
    console.error("Test email send failed:", error.message);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 },
    );
  }
}
