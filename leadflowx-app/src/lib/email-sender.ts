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
}

interface SendResult {
  success: boolean;
  messageId?: string;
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

    const htmlWithUnsubscribe = injectUnsubscribeLink(
      options.html,
      options.to,
      options.leadId,
    );

    const info = await transporter.sendMail({
      from: `"${account.email}" <${account.email}>`,
      to: options.to,
      subject: options.subject,
      html: htmlWithUnsubscribe,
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
          }),
        },
      });
    }

    return { success: true, messageId: info.messageId };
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
