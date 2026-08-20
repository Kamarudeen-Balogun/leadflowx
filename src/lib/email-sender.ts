import nodemailer from 'nodemailer';
import { prisma } from './prisma';
import { decrypt } from './encryption';
import { getCachedSettings } from './settings-cache';
import { wrapEmailHTML } from './email-styles';
import { createNotification } from './notifications';
import { SITE_URL } from './site';
import { signTrackedUrl } from './click-signing';

// Canonical public origin. Falls back to SITE_URL (the resolved production
// origin) rather than a stale ngrok/dev host so absolute links and the
// Message-ID domain are always correct in deployed environments.
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || SITE_URL;

// Domain used in the RFC-822 Message-ID we generate for every outbound email.
// Replies carry this id back in In-Reply-To/References, which is how we match
// them to the exact email we sent (see resolveReplyTarget in email-listener).
function messageIdDomain(): string {
  try {
    return new URL(APP_URL).hostname || new URL(SITE_URL).hostname;
  } catch {
    return new URL(SITE_URL).hostname;
  }
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  accountId?: string;
  leadId?: string;
  organizationId?: string; // needed for SentEmail + notifications
  sequenceId?: string;
  sequenceEmailId?: string;
  trackingId?: string; // Unique ID to track replies
  senderName?: string;
  senderTitle?: string;
  senderCompany?: string;
  templateStyle?: string;
  // Custom color set from a "custom" template. When omitted and templateStyle
  // is "custom", the sender resolves the org's default template colors.
  customColors?: {
    header?: string | null;
    accent?: string | null;
    bg?: string | null;
    text?: string | null;
    button?: string | null;
  } | null;
  isTest?: boolean; // test sends: track for reply round-trip, but don't notify
  // Clean, human-readable outbound body to archive on the SentEmail row so the
  // inbox conversation thread can show what was sent for one-off/manual sends.
  // Sequence sends leave this unset — their body already lives on SequenceEmail.
  // Pass the rendered (token-substituted) body BEFORE branding/tracking wrap so
  // the stored copy isn't polluted with pixels, footers, and template chrome.
  recordBody?: string;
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

  if (!account || (!account.smtpPass && !account.oauthRefreshToken)) {
    throw new Error('No active email account configured. Add an SMTP account or connect Gmail in Settings.');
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

  // If account has OAuth tokens but no SMTP, create a dummy transporter (won't be used)
  if (!account.smtpPass) {
    return { transporter: null, account };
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

/**
 * Rewrite <a href="..."> links in HTML to go through click tracking.
 * Skips: mailto:, anchors (#), unsubscribe links, and our own tracking URLs.
 */
function rewriteLinksForTracking(html: string, trackingId: string, appUrl: string): string {
  return html.replace(
    /href="(https?:\/\/[^"]+)"/gi,
    (match, url: string) => {
      // Don't rewrite our own tracking/unsubscribe URLs
      if (url.includes('/api/track/') || url.includes('/api/unsubscribe')) {
        return match;
      }
      const sig = signTrackedUrl(trackingId, url);
      const tracked = `${appUrl}/api/track/click/${trackingId}?url=${encodeURIComponent(url)}&sig=${sig}`;
      return `href="${tracked}"`;
    }
  );
}

export async function sendEmail(options: SendEmailOptions): Promise<SendResult> {
  try {
    const { transporter, account } = await getTransporter(options.accountId);

    // Fetch sender profile from settings if not provided
    let senderName = options.senderName;
    let senderTitle = options.senderTitle;
    let senderCompany = options.senderCompany;

    if (!senderName || !senderTitle || !senderCompany) {
      try {
        const settingsMap = await getCachedSettings(account.organizationId);
        senderName = senderName || settingsMap.senderName || account.email;
        senderTitle = senderTitle || settingsMap.senderTitle || "";
        senderCompany = senderCompany || settingsMap.senderCompany || "";
      } catch {
        senderName = senderName || account.email;
        senderTitle = senderTitle || "";
        senderCompany = senderCompany || "";
      }
    }

    // Generate tracking ID if not provided
    const trackingId = options.trackingId || `trk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // RFC-822 Message-ID we control. This is the reliable reply anchor: the
    // recipient's client echoes it in In-Reply-To/References when they reply.
    const rfcMessageId = `<${trackingId}@${messageIdDomain()}>`;

    // Wrap in template if not already full HTML. Resolve org branding (paid =
    // unlimited; free = lifetime demo allowance) so sequence/queued sends carry
    // the same custom style + logo as the direct composer. Falls back to the
    // plain platform look if branding can't be resolved.
    let html = options.html;
    if (!html.includes("<!DOCTYPE html>") && !html.includes("<body")) {
      const orgId = options.organizationId || account.organizationId;
      const { resolveOrgEmailBranding } = await import("./email-branding");
      const resolved = await resolveOrgEmailBranding(orgId, {
        templateStyle: options.templateStyle,
        customColors: options.customColors,
        senderCompany,
      });
      html = wrapEmailHTML(html, options.templateStyle || "professional", resolved.branding);
      // Burn one free-allowance unit for non-paid orgs that actually got
      // branding — but NEVER for a test send. A test email previews the real
      // branded look, so we still wrap it above; charging the lifetime demo
      // allowance for a preview would silently drain the free quota (a free org
      // that uploaded a logo lost a unit every time it hit "send test").
      if (resolved.willConsumeFreeSend && orgId && !options.isTest) {
        try {
          const { incrementFreeBrandedSendCount } = await import("./trial-branding");
          await incrementFreeBrandedSendCount(orgId);
        } catch {
          // Non-fatal: never block a send on allowance bookkeeping.
        }
      }
    }

    // Add tracking reference to email body
    const appUrl = SITE_URL;
    const trackingPixel = `<img src="${appUrl}/api/track/open/${trackingId}" width="1" height="1" style="display:none" alt="" />`;
    const htmlWithPixel = html.includes("</body>")
      ? html.replace("</body>", `${trackingPixel}<!-- tracking:${trackingId} --></body>`)
      : `${html}${trackingPixel}<!-- tracking:${trackingId} -->`;

    // Rewrite links for click tracking (skip unsubscribe/mailto/anchor links)
    const htmlWithTracking = rewriteLinksForTracking(htmlWithPixel, trackingId, appUrl);

    const htmlWithUnsubscribe = injectUnsubscribeLink(
      htmlWithTracking,
      options.to,
      options.leadId,
    );

    // Build from address with sender name
    const fromName = senderCompany ? `${senderName} — ${senderCompany}` : senderName;

    let messageId: string | undefined;

    // Check if account has OAuth tokens — use Gmail API instead of SMTP
    if (account.oauthRefreshToken) {
      const { sendViaGmailApi } = await import('./gmail-oauth');
      const result = await sendViaGmailApi(
        account.id,
        options.to,
        options.subject,
        htmlWithUnsubscribe,
        account.email,
        trackingId,
        options.leadId,
        rfcMessageId,
      );

      if (!result.success) {
        throw new Error(result.error);
      }

      messageId = result.messageId;
    } else {
      // Use SMTP
      if (!transporter) throw new Error('No transport method available');
      const fromAddress = `"${fromName}" <${account.email}>`;
      const info = await transporter.sendMail({
        from: fromAddress,
        to: options.to,
        subject: options.subject,
        html: htmlWithUnsubscribe,
        // Set our own Message-ID so replies map back to this exact email.
        messageId: rfcMessageId,
        headers: {
          'X-LeadFlowX-Tracking': trackingId,
          'X-LeadFlowX-Lead': options.leadId || '',
        },
      });
      messageId = info.messageId;
    }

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

    // Record the outbound email so replies can be matched back to it. This is
    // independent of sequences — manual sends and test sends are tracked too.
    const organizationId = options.organizationId || account.organizationId;
    if (organizationId) {
      try {
        await prisma.sentEmail.create({
          data: {
            organizationId,
            leadId: options.leadId || null,
            emailAccountId: account.id,
            trackingId,
            messageId: rfcMessageId,
            providerId: messageId || null,
            subject: options.subject,
            toEmail: options.to,
            isTest: !!options.isTest,
            body: options.recordBody ?? null,
          },
        });
      } catch (err) {
        console.error('[EmailSender] Failed to record SentEmail:', err);
      }
    }

    if (options.leadId) {
      await prisma.event.create({
        data: {
          type: 'email_sent',
          title: `Email sent to ${options.to}`,
          leadId: options.leadId,
          data: JSON.stringify({
            subject: options.subject,
            messageId,
            sequenceId: options.sequenceId,
            trackingId,
          }),
        },
      });

      // Notify on successful outreach (throttled). Skip for test sends.
      if (!options.isTest && organizationId) {
        try {
          await createNotification({
            type: 'email_sent',
            title: 'Email sent',
            message: `Outreach email sent to ${options.to}`,
            leadId: options.leadId,
            organizationId,
            data: { subject: options.subject, trackingId },
          });
        } catch (err) {
          console.error('[EmailSender] Failed to create email_sent notification:', err);
        }
      }
    }

    return { success: true, messageId, trackingId };
  } catch (error: any) {
    console.error('Email send failed:', error.message);

    if (options.sequenceEmailId) {
      await prisma.sequenceEmail.update({
        where: { id: options.sequenceEmailId },
        data: { status: 'failed' },
      });
    }

    // Surface send failures the user would otherwise never see. Skip test
    // sends (the test UI already reports the error inline).
    const failureOrgId = options.organizationId;
    if (!options.isTest && failureOrgId) {
      try {
        await createNotification({
          type: 'email_failed',
          title: 'Email failed to send',
          message: `Could not send to ${options.to}: ${error.message}`,
          leadId: options.leadId || null,
          organizationId: failureOrgId,
          skipDedup: true,
        });
      } catch (err) {
        console.error('[EmailSender] Failed to create email_failed notification:', err);
      }
    }

    return { success: false, error: error.message };
  }
}

export async function verifyConnection(accountId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { transporter, account } = await getTransporter(accountId);

    // If account uses OAuth, verify by getting a valid access token
    if (!transporter && account?.oauthRefreshToken) {
      const { getValidAccessToken } = await import('./gmail-oauth');
      await getValidAccessToken(account.id);
      return { ok: true };
    }

    await transporter!.verify();
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: error.message };
  }
}
