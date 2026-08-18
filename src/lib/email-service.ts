import { Resend } from 'resend';
import { SITE_URL } from './site';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Sender emails - use noreply for transactional, contact for replyable
const NOREPLY_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@codeflowx.dev';
const CONTACT_EMAIL = process.env.RESEND_CONTACT_EMAIL || 'contact@codeflowx.dev';

// Absolute origin for links in emails. Falls back to the resolved production
// SITE_URL (never localhost) so links in sent mail are always reachable.
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || SITE_URL;
const EMAIL_ASSETS_URL = process.env.EMAIL_ASSETS_URL || 'https://leadflowx-neon.vercel.app';
const SENDER_NAME = 'Kamaruden, CEO @LeadFlowX';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  useContactEmail?: boolean;
  // When set, adds RFC 8058 List-Unsubscribe headers so mail clients render a
  // native unsubscribe control. Only for marketing/lifecycle email.
  listUnsubscribeUrl?: string;
}

// ── Security Utilities ────────────────────────────────────────────────────────

export function generateVerificationCode(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(100000 + (array[0] % 900000));
}

export function generateSecureToken(): string {
  const array = new Uint32Array(4);
  crypto.getRandomValues(array);
  return Array.from(array, (n) => n.toString(16).padStart(8, '0')).join('');
}

// ── Email Sending ──────────────────────────────────────────────────────────────

export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  if (!resend) {
    console.warn('[Email] Resend not configured — email not sent');
    return { success: false, error: 'Email service not configured' };
  }

  const senderEmail = options.useContactEmail ? CONTACT_EMAIL : NOREPLY_EMAIL;

  const headers: Record<string, string> = {};
  if (options.listUnsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${options.listUnsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  try {
    await resend.emails.send({
      from: `${SENDER_NAME} <${senderEmail}>`,
      to: [options.to],
      subject: options.subject,
      html: options.html,
      text: options.text || stripHtml(options.html),
      ...(Object.keys(headers).length ? { headers } : {}),
    });
    console.log(`[Email] Successfully sent to ${options.to} from ${senderEmail}`);
    return { success: true };
  } catch (error: any) {
    console.error('[Email] Send failed:', error.message);
    return { success: false, error: error.message };
  }
}

// ─- Email Templates ────────────────────────────────────────────────────────────

const emailStyles = `font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0F172A; color: #F8FAFC;`;
const buttonStyles = `display: inline-block; background: linear-gradient(135deg, #3B82F6, #8B5CF6); color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;`;
const codeBoxStyles = `background: linear-gradient(135deg, #1E293B, #334155); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;`;

// Exported so admin-authored lifecycle email bodies (stored in the DB) can be
// wrapped in the same branded layout as the hardcoded templates. The `content`
// is the inner HTML fragment (typically a `<tr><td>...</td></tr>` block).
export function wrapLifecycleEmail(content: string, title: string): string {
  return getEmailWrapper(content, title);
}

function getEmailWrapper(content: string, title: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${title}</title><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"></head><body style="${emailStyles} margin: 0; padding: 0;"><table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; margin: 0 auto; padding: 24px;"><tr><td style="text-align: center; padding-bottom: 32px;"><table cellpadding="0" cellspacing="0" style="display: inline-block;"><tr><td style="padding-right: 12px;"><img src="${EMAIL_ASSETS_URL}/logo.svg" alt="LeadFlowX" style="width: 40px; height: 40px; display: inline-block; vertical-align: middle;" /></td><td style="vertical-align: middle;"><span style="font-size: 20px; font-weight: 700; color: #F8FAFC; letter-spacing: -0.5px;">LeadFlowX</span></td></tr></table></td></tr>${content}<tr><td style="padding-top: 32px; border-top: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 12px; color: #64748B; text-align: center; margin: 0;">LeadFlowX - AI-Powered B2B Lead Intelligence Platform</p><p style="font-size: 11px; color: #475569; text-align: center; margin: 8px 0 0;"><a href="mailto:${CONTACT_EMAIL}" style="color: #3B82F6; text-decoration: none;">${CONTACT_EMAIL}</a></p></td></tr></table></body></html>`;
}

export function confirmationEmailCode(code: string, name?: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">${name ? `Hi ${name},` : 'Hello,'}</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Please confirm your email address to get started with LeadFlowX.</p><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="${codeBoxStyles}"><p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Confirmation Code</p><p style="font-size: 36px; font-weight: 700; letter-spacing: 8px; margin: 0; color: #3B82F6;">${code}</p></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">This code expires in <strong style="color: #F8FAFC;">5 minutes</strong>.<br />If you didn't create an account, you can safely ignore this email.</p></td></tr>`;
  return { subject: 'Confirm your email - LeadFlowX', html: getEmailWrapper(content, 'Confirm Your Email'), text: `Your LeadFlowX confirmation code is: ${code}. This code expires in 5 minutes.` };
}

export function passwordResetEmail(code: string, name?: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Reset Your Password</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">${name ? `Hi ${name},` : 'Hello,'} we received a request to reset your password.</p><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="${codeBoxStyles}"><p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Reset Code</p><p style="font-size: 36px; font-weight: 700; letter-spacing: 8px; margin: 0; color: #3B82F6;">${code}</p></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">This code expires in <strong style="color: #F8FAFC;">5 minutes</strong>.<br />If you didn't request a password reset, please ignore this email.</p></td></tr>`;
  return { subject: 'Reset your password - LeadFlowX', html: getEmailWrapper(content, 'Reset Your Password'), text: `Your LeadFlowX password reset code is: ${code}. This code expires in 5 minutes.` };
}

export function welcomeEmail(name: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Welcome, ${name}!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Your LeadFlowX account is ready. Start converting leads into customers.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; font-weight: 600; color: #F8FAFC; margin: 0 0 12px;">What you can do with LeadFlowX:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Capture leads from any source</li><li style="margin-bottom: 8px;">AI-powered lead enrichment and scoring</li><li style="margin-bottom: 8px;">Automated outreach sequences</li><li style="margin-bottom: 8px;">Track replies with sentiment analysis</li><li>Build custom automation workflows</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">Go to Dashboard</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Questions? Reply to this email and I'll personally help you get started.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: 'Welcome to LeadFlowX', html: getEmailWrapper(content, 'Welcome to LeadFlowX'), text: `Welcome to LeadFlowX, ${name}! Your account is ready. Go to ${APP_URL}/dashboard to get started.`, useContactEmail: true };
}

export function emailChangedEmail(newEmail: string, code: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Confirm Email Change</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">You requested to change your email to <strong style="color: #F8FAFC;">${newEmail}</strong>.</p><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="${codeBoxStyles}"><p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Confirmation Code</p><p style="font-size: 36px; font-weight: 700; letter-spacing: 8px; margin: 0; color: #3B82F6;">${code}</p></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">This code expires in <strong style="color: #F8FAFC;">5 minutes</strong>.<br />If you didn't request this change, please secure your account immediately.</p></td></tr>`;
  return { subject: 'Confirm email change - LeadFlowX', html: getEmailWrapper(content, 'Confirm Email Change'), text: `Your email change confirmation code is: ${code}. This code expires in 5 minutes.` };
}

// ── Account Deletion ────────────────────────────────────────────────────────────
// Deletion is a two-step, admin-reviewed flow. deleteAccountEmail carries the
// verification code the user enters to *submit* the request; accountDeletedEmail
// confirms the account was purged once an admin approves; deletionRejectedEmail
// tells the user their request was declined (nothing was deleted).

export function deleteAccountEmail(code: string, name?: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Confirm Account Deletion</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">${name ? `Hi ${name},` : 'Hello,'} enter this code to submit your account deletion request for review.</p><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="${codeBoxStyles}"><p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Deletion Code</p><p style="font-size: 36px; font-weight: 700; letter-spacing: 8px; margin: 0; color: #3B82F6;">${code}</p></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">This code expires in <strong style="color: #F8FAFC;">5 minutes</strong>. Your data is <strong style="color: #F8FAFC;">not</strong> deleted yet — the request is reviewed first.<br />If you didn't request this, ignore this email and consider changing your password.</p></td></tr>`;
  return { subject: 'Confirm your account deletion - LeadFlowX', html: getEmailWrapper(content, 'Confirm Account Deletion'), text: `Your LeadFlowX account deletion code is: ${code}. It expires in 5 minutes. Your data is not deleted yet. If you didn't request this, ignore this email.` };
}

export function accountDeletedEmail(name?: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Your Account Has Been Deleted</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">${name ? `Hi ${name},` : 'Hello,'} your LeadFlowX account and all of its data have been permanently deleted, as you requested.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(30, 41, 59, 0.5); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(255,255,255,0.1);"><tr><td style="padding: 20px;"><p style="font-size: 13px; color: #CBD5E1; margin: 0; line-height: 1.6;">This includes your profile, workspace, leads, campaigns, and all associated records. This action is permanent and cannot be undone.</p></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 0;">You're always welcome back — you can create a new account any time.<br />If you didn't request this, please reply to this email right away.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: 'Your LeadFlowX account has been deleted', html: getEmailWrapper(content, 'Account Deleted'), text: `${name ? `Hi ${name},` : 'Hello,'} your LeadFlowX account and all of its data have been permanently deleted, as you requested. This is permanent and cannot be undone. If you didn't request this, reply to this email right away.`, useContactEmail: true };
}

export function deletionRejectedEmail(name?: string, note?: string): Omit<EmailOptions, 'to'> {
  // `note` is admin-authored free text interpolated into HTML — the caller must
  // escape it (mirror feedbackReplyEmail's route-side sanitizeString) before
  // passing it here.
  const noteBlock = note && note.trim()
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">Note from our team</p><p style="font-size: 14px; color: #CBD5E1; margin: 0; line-height: 1.6;">${note}</p></td></tr></table>`
    : '';
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Deletion Request Declined</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">${name ? `Hi ${name},` : 'Hello,'} we reviewed your account deletion request and it was not approved. Your account and data are unchanged.</p>${noteBlock}<p style="font-size: 13px; color: #64748B; text-align: center; margin: 0;">If you have questions or still want to delete your account, just reply to this email.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: 'Your account deletion request was declined - LeadFlowX', html: getEmailWrapper(content, 'Deletion Request Declined'), text: `${name ? `Hi ${name},` : 'Hello,'} your account deletion request was not approved. Your account and data are unchanged.${note && note.trim() ? ` Note: ${note}` : ''} Reply to this email with any questions.`, useContactEmail: true };
}

// ── Digest Emails ──────────────────────────────────────────────────────────────

export interface LeadUpdate {
  totalLeads: number;
  newLeads: number;
  highIntent: number;
  enriched: number;
  contacted: number;
  replied: number;
}

export function weeklyDigestEmail(name: string, stats: LeadUpdate): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Your Weekly Summary</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, here's how your leads performed this week.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 16px;"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 36px; font-weight: 700; color: #3B82F6; margin: 0;">${stats.newLeads}</p><p style="font-size: 12px; color: #94A3B8; margin: 4px 0 0;">New Leads</p></td><td style="padding: 20px; text-align: center; border-left: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 36px; font-weight: 700; color: #10B981; margin: 0;">${stats.highIntent}</p><p style="font-size: 12px; color: #94A3B8; margin: 4px 0 0;">High Intent</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(139, 92, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 28px; font-weight: 700; color: #8B5CF6; margin: 0;">${stats.enriched}</p><p style="font-size: 12px; color: #94A3B8; margin: 4px 0 0;">AI Enriched</p></td><td style="padding: 20px; text-align: center; border-left: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 28px; font-weight: 700; color: #F59E0B; margin: 0;">${stats.contacted}</p><p style="font-size: 12px; color: #94A3B8; margin: 4px 0 0;">Contacted</p></td><td style="padding: 20px; text-align: center; border-left: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 28px; font-weight: 700; color: #10B981; margin: 0;">${stats.replied}</p><p style="font-size: 12px; color: #94A3B8; margin: 4px 0 0;">Replies</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">View Full Report</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Keep up the great work! Your pipeline is growing.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: `Weekly Lead Summary - ${stats.newLeads} new leads`, html: getEmailWrapper(content, 'Weekly Summary'), text: `Hi ${name}, this week you got ${stats.newLeads} new leads, ${stats.highIntent} high-intent prospects, and ${stats.replied} replies.`, useContactEmail: true };
}

export function dailyDigestEmail(name: string, stats: LeadUpdate): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Daily Update</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, here's today's activity.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 16px; text-align: center;"><p style="font-size: 28px; font-weight: 700; color: #3B82F6; margin: 0;">${stats.newLeads}</p><p style="font-size: 11px; color: #94A3B8; margin: 4px 0 0;">New Today</p></td><td style="padding: 16px; text-align: center; border-left: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 28px; font-weight: 700; color: #10B981; margin: 0;">${stats.replied}</p><p style="font-size: 11px; color: #94A3B8; margin: 4px 0 0;">Replies</p></td><td style="padding: 16px; text-align: center; border-left: 1px solid rgba(255,255,255,0.1);"><p style="font-size: 28px; font-weight: 700; color: #8B5CF6; margin: 0;">${stats.contacted}</p><p style="font-size: 11px; color: #94A3B8; margin: 4px 0 0;">Contacted</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">View Dashboard</a></td></tr></table><p style="font-size: 12px; color: #64748B; text-align: center; margin: 24px 0 0;">You can change your notification preferences in settings.</p></td></tr>`;
  return { subject: `Daily Update: ${stats.newLeads} new leads, ${stats.replied} replies`, html: getEmailWrapper(content, 'Daily Update'), text: `Hi ${name}, today you got ${stats.newLeads} new leads and ${stats.replied} replies.` };
}

export function highIntentLeadAlert(name: string, leadName: string, leadCompany: string, leadEmail: string, score: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">High-Intent Lead Alert</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, a high-intent lead just landed in your pipeline.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(59, 130, 246, 0.2)); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(16, 185, 129, 0.3);"><tr><td style="padding: 24px;"><p style="font-size: 18px; font-weight: 600; color: #F8FAFC; margin: 0 0 8px;">${leadName}</p><p style="font-size: 14px; color: #94A3B8; margin: 0 0 16px;">${leadCompany} - ${leadEmail}</p><table cellpadding="0" cellspacing="0"><tr><td style="background: rgba(16, 185, 129, 0.3); border-radius: 20px; padding: 8px 16px;"><p style="font-size: 14px; font-weight: 600; color: #10B981; margin: 0;">Intent Score: ${score}%</p></td></tr></table></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">Take Action</a></td></tr></table><p style="font-size: 12px; color: #64748B; text-align: center; margin: 24px 0 0;">High-intent leads are more likely to convert when contacted quickly.</p></td></tr>`;
  return { subject: `High-Intent Lead: ${leadName} from ${leadCompany}`, html: getEmailWrapper(content, 'High-Intent Lead Alert'), text: `Hi ${name}, you have a new high-intent lead: ${leadName} from ${leadCompany} with an intent score of ${score}%.`, useContactEmail: true };
}

export function replyReceivedEmail(name: string, leadName: string, leadCompany: string, sentiment: 'positive' | 'neutral' | 'negative', preview: string): Omit<EmailOptions, 'to'> {
  const sentimentColors = { positive: { bg: 'rgba(16, 185, 129, 0.2)', text: '#10B981', label: 'Positive' }, neutral: { bg: 'rgba(59, 130, 246, 0.2)', text: '#3B82F6', label: 'Neutral' }, negative: { bg: 'rgba(239, 68, 68, 0.2)', text: '#EF4444', label: 'Negative' } };
  const s = sentimentColors[sentiment];
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">New Reply Received</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, ${leadName} replied to your outreach.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 16px;"><tr><td style="padding: 20px;"><p style="font-size: 16px; font-weight: 600; color: #F8FAFC; margin: 0 0 4px;">${leadName}</p><p style="font-size: 13px; color: #94A3B8; margin: 0;">${leadCompany}</p></td><td style="padding: 20px; text-align: right;"><span style="background: ${s.bg}; color: ${s.text}; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600;">${s.label}</span></td></tr></table><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(30, 41, 59, 0.5); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(255,255,255,0.1);"><tr><td style="padding: 16px;"><p style="font-size: 13px; color: #CBD5E1; margin: 0; font-style: italic;">"${preview.substring(0, 200)}${preview.length > 200 ? '...' : ''}"</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">View Full Reply</a></td></tr></table><p style="font-size: 12px; color: #64748B; text-align: center; margin: 24px 0 0;">AI detected this as a ${sentiment} response.</p></td></tr>`;
  return { subject: `New reply from ${leadName} - ${s.label}`, html: getEmailWrapper(content, 'New Reply'), text: `Hi ${name}, ${leadName} from ${leadCompany} replied. Sentiment: ${sentiment}.`, useContactEmail: true };
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// ── Support Reply ────────────────────────────────────────────────────────────
// Styled reply an admin sends from /flow/feedback back to a user who submitted
// the in-app Contact Support form. Uses the same branded wrapper as the welcome
// and lifecycle emails, and sends from the replyable contact address.
export function feedbackReplyEmail(
  name: string | null | undefined,
  originalSubject: string,
  replyBody: string
): Omit<EmailOptions, 'to'> {
  // Preserve the admin's line breaks; each source line is already escaped by the
  // API route before this runs.
  const bodyHtml = replyBody
    .split('\n')
    .map((line) => line.trim() === '' ? '<br />' : `<p style="font-size: 14px; color: #CBD5E1; margin: 0 0 12px; line-height: 1.6;">${line}</p>`)
    .join('');

  const content = `<tr><td><h1 style="font-size: 22px; font-weight: 700; margin: 0 0 8px; text-align: center;">${name ? `Hi ${name},` : 'Hello,'}</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Thanks for reaching out to LeadFlowX support.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;">${bodyHtml}</td></tr></table><p style="font-size: 12px; color: #64748B; text-align: center; margin: 0 0 8px;">In reply to: <strong style="color: #94A3B8;">${originalSubject}</strong></p><p style="font-size: 13px; color: #64748B; text-align: center; margin: 16px 0 0;">Just reply to this email if you need anything else.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">The LeadFlowX Team</strong></p></td></tr>`;
  return {
    subject: `Re: ${originalSubject}`,
    html: getEmailWrapper(content, 'LeadFlowX Support'),
    text: `${name ? `Hi ${name},` : 'Hello,'}\n\n${replyBody}\n\nIn reply to: ${originalSubject}\n\nBest regards,\nThe LeadFlowX Team`,
    useContactEmail: true,
  };
}

// ── Segment-Based Emails ────────────────────────────────────────────────────────

import { UserSegment } from './user-segmentation';

// Returns the marketing email for a segment, or `null` when that segment should
// not receive a proactive email. `active_free_user` is the default fallthrough
// of segmentUser(), so returning a template there would mail every engaged user
// on every run — we deliberately send nothing and let them use the product.
export function getSegmentEmail(segment: UserSegment, name: string, metrics: { leadsCreated: number; daysSinceSignup: number; trialEndsAt?: Date | null }): Omit<EmailOptions, 'to'> | null {
  switch (segment) {
    case 'new_onboarding': return onboardingEmail(name, metrics.daysSinceSignup);
    case 'upgrade_candidate': return upgradeCandidateEmail(name, metrics.leadsCreated);
    case 'high_value_prospect': return highValueProspectEmail(name, metrics.leadsCreated);
    case 'trial_expired': return trialExpiredEmail(name);
    case 'dormant': return dormantUserEmail(name, metrics.daysSinceSignup);
    case 're_engagement': return reEngagementEmail(name, metrics.leadsCreated);
    case 'at_risk_churn': return atRiskChurnEmail(name);
    case 'active_power_user': return powerUserAppreciationEmail(name, metrics.leadsCreated);
    // active_free_user + any unmapped segment: no proactive marketing email.
    default: return null;
  }
}

function onboardingEmail(name: string, daysSinceSignup: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Getting Started with LeadFlowX</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, you've been with us for ${daysSinceSignup} day${daysSinceSignup !== 1 ? 's' : ''}. Here's how to get the most out of the platform.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; font-weight: 600; color: #F8FAFC; margin: 0 0 12px;">Quick Setup Checklist:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Connect your email account (Gmail/SMTP)</li><li style="margin-bottom: 8px;">Add your first lead</li><li style="margin-bottom: 8px;">Watch AI enrich and score it</li><li>Send your first outreach email</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">Complete Setup</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Need help? Just reply to this email and I'll personally assist you.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: 'Getting Started with LeadFlowX - Your Quick Setup Guide', html: getEmailWrapper(content, 'Getting Started'), text: `Hi ${name}, welcome to LeadFlowX! Here's your quick setup checklist. Get started at ${APP_URL}/dashboard`, useContactEmail: true };
}

function activeFreeUserEmail(name: string, leadsCreated: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Great Progress!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, you've already added ${leadsCreated} leads to LeadFlowX.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(16, 185, 129, 0.1); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(16, 185, 129, 0.3);"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 14px; color: #10B981; margin: 0 0 8px;">Pro Tip</p><p style="font-size: 13px; color: #CBD5E1; margin: 0;">Upgrade to Pro to unlock unlimited leads, advanced AI enrichment, and priority support.</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/subscription" style="${buttonStyles}">See Upgrade Options</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Keep up the momentum!<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: `${leadsCreated} leads and counting! Here's how to do more`, html: getEmailWrapper(content, 'Great Progress'), text: `Hi ${name}, you've added ${leadsCreated} leads! Upgrade for unlimited leads at ${APP_URL}/subscription`, useContactEmail: true };
}

function upgradeCandidateEmail(name: string, leadsCreated: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">You're Hitting Limits!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, with ${leadsCreated}+ leads, you're outgrowing the free plan. Let's unlock your full potential.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(59, 130, 246, 0.2)); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(139, 92, 246, 0.3);"><tr><td style="padding: 24px;"><p style="font-size: 16px; font-weight: 600; color: #F8FAFC; margin: 0 0 16px; text-align: center;">Upgrade to Pro - Limited Time Offer</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Unlimited leads</li><li style="margin-bottom: 8px;">Advanced AI enrichment</li><li style="margin-bottom: 8px;">Unlimited email sequences</li><li style="margin-bottom: 8px;">Priority support</li><li>Advanced analytics</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/subscription?upgrade=true" style="${buttonStyles}">Upgrade Now - 20% Off</a></td></tr></table><p style="font-size: 12px; color: #64748B; text-align: center; margin: 16px 0 0;">Use code <strong style="color: #8B5CF6;">GROWTH20</strong> for 20% off your first 3 months</p></td></tr>`;
  return { subject: `You've outgrown the free plan! Special offer inside`, html: getEmailWrapper(content, 'Upgrade Offer'), text: `Hi ${name}, with ${leadsCreated}+ leads, upgrade to Pro. Use code GROWTH20 for 20% off at ${APP_URL}/subscription`, useContactEmail: true };
}

function highValueProspectEmail(name: string, leadsCreated: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">You're Building Something Great!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, I noticed you've added ${leadsCreated} leads. That's serious momentum!</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; color: #F8FAFC; margin: 0 0 12px;">I'd love to help you get even more value from LeadFlowX:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Personal 1-on-1 onboarding call</li><li style="margin-bottom: 8px;">Custom workflow setup</li><li style="margin-bottom: 8px;">Strategy session for your use case</li><li>Special upgrade discount</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/subscription?prospect=true" style="${buttonStyles}">Book Your Free Session</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Just reply to this email if you'd prefer to chat directly.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: `${leadsCreated} leads! Let's maximize your results - free session`, html: getEmailWrapper(content, 'Special Offer'), text: `Hi ${name}, you've added ${leadsCreated} leads! Book a free 1-on-1 session at ${APP_URL}/subscription`, useContactEmail: true };
}

function trialExpiredEmail(name: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Don't Lose Your Progress!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, your trial has ended. But your leads are still here waiting for you!</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(239, 68, 68, 0.1); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(239, 68, 68, 0.3);"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 14px; color: #F8FAFC; margin: 0 0 8px;">Your leads and automations are paused</p><p style="font-size: 13px; color: #94A3B8; margin: 0;">Reactivate now to continue converting leads into customers</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(59, 130, 246, 0.2)); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 16px; font-weight: 600; color: #10B981; margin: 0 0 8px;">Special Comeback Offer</p><p style="font-size: 13px; color: #CBD5E1; margin: 0;">Get 30% off your first month with code <strong style="color: #10B981;">COMEBACK30</strong></p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/subscription?reactivate=true" style="${buttonStyles}">Reactivate Now</a></td></tr></table></td></tr>`;
  return { subject: 'Your trial ended - Special 30% off to continue', html: getEmailWrapper(content, 'Trial Ended'), text: `Hi ${name}, your trial ended. Reactivate with 30% off using code COMEBACK30 at ${APP_URL}/subscription`, useContactEmail: true };
}

function dormantUserEmail(name: string, daysSinceSignup: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">We Miss You!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, it's been a while since you checked in on LeadFlowX. Your account is still here!</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; color: #F8FAFC; margin: 0 0 12px;">Here's what you're missing:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">AI-powered lead enrichment</li><li style="margin-bottom: 8px;">Automated outreach sequences</li><li style="margin-bottom: 8px;">Real-time intent scoring</li><li>Custom automation workflows</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">Jump Back In</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Not sure where to start? Just reply to this email and I'll help you personally.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: "We miss you! Come back and see what's new", html: getEmailWrapper(content, 'We Miss You'), text: `Hi ${name}, it's been a while! Your LeadFlowX account is still here. Jump back in at ${APP_URL}/dashboard`, useContactEmail: true };
}

function reEngagementEmail(name: string, leadsCreated: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Your ${leadsCreated} Leads Are Waiting!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, you have ${leadsCreated} leads in your pipeline that haven't been contacted recently.</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(245, 158, 11, 0.1); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(245, 158, 11, 0.3);"><tr><td style="padding: 20px; text-align: center;"><p style="font-size: 14px; color: #F59E0B; margin: 0 0 8px;">Quick Win Alert</p><p style="font-size: 13px; color: #CBD5E1; margin: 0;">Studies show leads contacted within 5 minutes are 100x more likely to convert. Let's get those leads moving!</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard?filter=pending" style="${buttonStyles}">Resume Outreach</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Need help getting back on track? Reply to this email.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: `Your ${leadsCreated} leads are waiting - Time to reconnect`, html: getEmailWrapper(content, 'Leads Waiting'), text: `Hi ${name}, you have ${leadsCreated} leads waiting for follow-up. Resume outreach at ${APP_URL}/dashboard`, useContactEmail: true };
}

function atRiskChurnEmail(name: string): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">Let's Fix This Together</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, I noticed you haven't been as active lately. Is something not working for you?</p><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; color: #F8FAFC; margin: 0 0 12px;">I want to personally help you succeed:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Free strategy call (no strings attached)</li><li style="margin-bottom: 8px;">Custom setup assistance</li><li style="margin-bottom: 8px;">Tips for your specific use case</li><li>Special retention offer if you stay</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="mailto:${CONTACT_EMAIL}?subject=Help me succeed with LeadFlowX" style="${buttonStyles}">Let's Talk</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Your success is my priority. Just hit reply.<br /><br />Best regards,<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: "Can I help? Let's make LeadFlowX work for you", html: getEmailWrapper(content, "Let's Talk"), text: `Hi ${name}, I noticed you haven't been as active. I'd like to offer a free strategy call. Just reply to this email.`, useContactEmail: true };
}

function powerUserAppreciationEmail(name: string, leadsCreated: number): Omit<EmailOptions, 'to'> {
  const content = `<tr><td><h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">You're a Power User!</h1><p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">Hi ${name}, with ${leadsCreated}+ leads managed, you're getting serious value from LeadFlowX. Thank you for being a valued customer!</p><table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(16, 185, 129, 0.2)); border-radius: 12px; margin-bottom: 24px; border: 1px solid rgba(139, 92, 246, 0.3);"><tr><td style="padding: 24px; text-align: center;"><p style="font-size: 16px; font-weight: 600; color: #F8FAFC; margin: 0 0 8px;">Exclusive Power User Perks</p><p style="font-size: 13px; color: #CBD5E1; margin: 0;">As a thank you, enjoy early access to new features and priority support.</p></td></tr></table><table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(59, 130, 246, 0.1); border-radius: 12px; margin-bottom: 24px;"><tr><td style="padding: 20px;"><p style="font-size: 14px; color: #F8FAFC; margin: 0 0 12px;">New features you might love:</p><ul style="font-size: 13px; color: #CBD5E1; margin: 0; padding-left: 20px;"><li style="margin-bottom: 8px;">Advanced workflow automations</li><li style="margin-bottom: 8px;">Custom reporting dashboard</li><li>Team collaboration features</li></ul></td></tr></table><table width="100%" cellpadding="0" cellspacing="0"><tr><td style="text-align: center;"><a href="${APP_URL}/dashboard" style="${buttonStyles}">Explore New Features</a></td></tr></table><p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">Have feedback? I'd love to hear from you. Just reply to this email.<br /><br />Thank you for being amazing!<br /><strong style="color: #F8FAFC;">Kamaruden</strong></p></td></tr>`;
  return { subject: "You're a Power User! Exclusive perks inside", html: getEmailWrapper(content, 'Power User'), text: `Hi ${name}, thank you for being a power user with ${leadsCreated}+ leads! Explore new features at ${APP_URL}/dashboard`, useContactEmail: true };
}
