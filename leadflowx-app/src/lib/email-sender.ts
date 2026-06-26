import nodemailer from 'nodemailer';
import { prisma } from './prisma';
import { decrypt } from './encryption';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://chip-chaplain-tapeless.ngrok-free.dev';

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  accountId?: string;
  leadId?: string;
  sequenceId?: string;
  sequenceEmailId?: string;
  trackingId?: string; // Unique ID to track replies
}

interface SendResult {
  success: boolean;
  messageId?: string;
  trackingId?: string;
  error?: string;
}

async function getTransporter(accountId?: string) {
  let account;

  if (accountId) {
    account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  }

  if (!account) {
    account = await prisma.emailAccount.findFirst({
      where: { isActive: true, isDefault: true },
    });
  }

  if (!account) {
    account = await prisma.emailAccount.findFirst({
      where: { isActive: true },
    });
  }

  if (!account || !account.smtpPass) {
    throw new Error('No active email account configured. Add an SMTP account in Settings.');
  }

  if (account.emailsSentToday >= account.dailyLimit) {
    const lastReset = new Date(account.lastResetAt);
    const now = new Date();
    if (now.getDate() !== lastReset.getDate() || now.getMonth() !== lastReset.getMonth()) {
      await prisma.emailAccount.update({
        where: { id: account.id },
        data: { emailsSentToday: 0, lastResetAt: now },
      });
    } else {
      throw new Error(`Daily email limit reached (${account.dailyLimit}). Try again tomorrow.`);
    }
  }

  const password = decrypt(account.smtpPass).replace(/\s+/g, ''); // Strip spaces from app passwords

  const transporter = nodemailer.createTransport({
    host: account.smtpHost!,
    port: account.smtpPort!,
    secure: account.smtpPort === 465,
    auth: {
      user: account.smtpUser || account.email,
      pass: password,
    },
  });

  return { transporter, account };
}

function wrapEmailHTML(content: string): string {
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
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">LeadFlowX</span>
                  </td>
                  <td align="right">
                    <span style="color:rgba(255,255,255,0.7);font-size:12px;">Autonomous CRM</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function injectUnsubscribeLink(html: string, email: string, leadId?: string): string {
  const params = new URLSearchParams({ email });
  if (leadId) params.set('leadId', leadId);

  const unsubscribeUrl = `${APP_URL}/api/unsubscribe?${params.toString()}`;

  if (html.includes('{{unsubscribeUrl}}')) {
    return html.replace(/\{\{unsubscribeUrl\}\}/g, unsubscribeUrl);
  }

  const unsubscribeFooter = `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;">
      <tr>
        <td style="text-align:center;font-size:12px;color:#9ca3af;">
          Sent via LeadFlowX Autonomous CRM &middot;
          <a href="${unsubscribeUrl}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a>
        </td>
      </tr>
    </table>`;

  if (html.includes('</body>')) {
    return html.replace('</body>', `${unsubscribeFooter}</body>`);
  }

  return html + unsubscribeFooter;
}

export async function sendEmail(options: SendEmailOptions): Promise<SendResult> {
  try {
    const { transporter, account } = await getTransporter(options.accountId);

    // Generate tracking ID if not provided
    const trackingId = options.trackingId || `trk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Wrap in template if not already a full HTML document
    let html = options.html;
    if (!html.includes('<!DOCTYPE html>') && !html.includes('<body')) {
      html = wrapEmailHTML(html);
    }

    // Add tracking reference to email body
    const htmlWithTracking = html.includes('</body>')
      ? html.replace('</body>', `<!-- tracking:${trackingId} --></body>`)
      : `${html}<!-- tracking:${trackingId} -->`;

    const htmlWithUnsubscribe = injectUnsubscribeLink(
      htmlWithTracking,
      options.to,
      options.leadId,
    );

    const info = await transporter.sendMail({
      from: `"${account.email}" <${account.email}>`,
      to: options.to,
      subject: options.subject,
      html: htmlWithUnsubscribe,
      headers: {
        'X-LeadFlowX-Tracking': trackingId,
        'X-LeadFlowX-Lead': options.leadId || '',
      },
    });

    await prisma.emailAccount.update({
      where: { id: account.id },
      data: { emailsSentToday: { increment: 1 } },
    });

    if (options.sequenceEmailId) {
      await prisma.sequenceEmail.update({
        where: { id: options.sequenceEmailId },
        data: { status: 'sent', sentAt: new Date() },
      });
    }

    if (options.leadId) {
      await prisma.event.create({
        data: {
          type: 'email_sent',
          title: `Email sent to ${options.to}`,
          leadId: options.leadId,
          data: JSON.stringify({
            subject: options.subject,
            messageId: info.messageId,
            sequenceId: options.sequenceId,
            trackingId,
          }),
        },
      });
    }

    return { success: true, messageId: info.messageId, trackingId };
  } catch (error: any) {
    console.error('Email send failed:', error.message);

    if (options.sequenceEmailId) {
      await prisma.sequenceEmail.update({
        where: { id: options.sequenceEmailId },
        data: { status: 'failed' },
      });
    }

    return { success: false, error: error.message };
  }
}

export async function verifyConnection(accountId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { transporter } = await getTransporter(accountId);
    await transporter.verify();
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: error.message };
  }
}
