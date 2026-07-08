import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@leadflowx.com';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  if (!resend) {
    console.warn('[Email] Resend not configured — email not sent');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    await resend.emails.send({
      from: `LeadFlowX <${FROM_EMAIL}>`,
      to: [options.to],
      subject: options.subject,
      html: options.html,
      text: options.text || stripHtml(options.html),
    });
    return { success: true };
  } catch (error: any) {
    console.error('[Email] Send failed:', error.message);
    return { success: false, error: error.message };
  }
}

// ─ Email Templates ────────────────────────────────────────────────────────

export function confirmationEmailCode(code: string): EmailOptions {
  return {
    to: '', // Set by caller
    subject: 'Confirm your LeadFlowX email',
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;background:#0F172A;border-radius:12px;overflow:hidden;">
        <div style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px;text-align:center;">
          <img src="${APP_URL}/logo.svg" alt="LeadFlowX" style="width:40px;height:40px;" />
          <h1 style="color:#fff;font-size:20px;margin:12px 0 0;">Confirm Your Email</h1>
        </div>
        <div style="padding:32px 24px;color:#F8FAFC;">
          <p style="font-size:14px;color:#94A3B8;margin:0 0 24px;">Enter this code to confirm your email address:</p>
          <div style="background:#1E293B;border-radius:8px;padding:16px;text-align:center;margin-bottom:24px;">
            <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#3B82F6;">${code}</span>
          </div>
          <p style="font-size:12px;color:#64748B;margin:0;">This code expires in 10 minutes. If you didn't create an account, you can safely ignore this email.</p>
        </div>
        <div style="background:#1E293B;padding:16px;text-align:center;">
          <p style="font-size:11px;color:#64748B;margin:0;">&copy; 2026 LeadFlowX. AI-Powered B2B CRM.</p>
        </div>
      </div>
    `,
    text: `Your LeadFlowX confirmation code is: ${code}. This code expires in 10 minutes.`,
  };
}

export function passwordResetEmail(code: string): EmailOptions {
  return {
    to: '',
    subject: 'Reset your LeadFlowX password',
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;background:#0F172A;border-radius:12px;overflow:hidden;">
        <div style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px;text-align:center;">
          <img src="${APP_URL}/logo.svg" alt="LeadFlowX" style="width:40px;height:40px;" />
          <h1 style="color:#fff;font-size:20px;margin:12px 0 0;">Reset Your Password</h1>
        </div>
        <div style="padding:32px 24px;color:#F8FAFC;">
          <p style="font-size:14px;color:#94A3B8;margin:0 0 24px;">Use this code to reset your password:</p>
          <div style="background:#1E293B;border-radius:8px;padding:16px;text-align:center;margin-bottom:24px;">
            <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#3B82F6;">${code}</span>
          </div>
          <p style="font-size:12px;color:#64748B;margin:0;">This code expires in 10 minutes. If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
        <div style="background:#1E293B;padding:16px;text-align:center;">
          <p style="font-size:11px;color:#64748B;margin:0;">&copy; 2026 LeadFlowX. AI-Powered B2B CRM.</p>
        </div>
      </div>
    `,
    text: `Your LeadFlowX password reset code is: ${code}. This code expires in 10 minutes.`,
  };
}

export function welcomeEmail(name: string): EmailOptions {
  return {
    to: '',
    subject: 'Welcome to LeadFlowX!',
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;background:#0F172A;border-radius:12px;overflow:hidden;">
        <div style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px;text-align:center;">
          <img src="${APP_URL}/logo.svg" alt="LeadFlowX" style="width:40px;height:40px;" />
          <h1 style="color:#fff;font-size:20px;margin:12px 0 0;">Welcome, ${name}!</h1>
        </div>
        <div style="padding:32px 24px;color:#F8FAFC;">
          <p style="font-size:14px;color:#94A3B8;margin:0 0 16px;">Your account is ready. Here's what you can do:</p>
          <ul style="font-size:14px;color:#F8FAFC;margin:0 0 24px;padding-left:20px;">
            <li style="margin-bottom:8px;">Capture leads from any source</li>
            <li style="margin-bottom:8px;">AI enriches and scores each lead</li>
            <li style="margin-bottom:8px;">Automated outreach sequences</li>
            <li>Track replies with sentiment analysis</li>
          </ul>
          <a href="${APP_URL}/dashboard" style="display:block;text-align:center;background:#3B82F6;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Go to Dashboard</a>
        </div>
        <div style="background:#1E293B;padding:16px;text-align:center;">
          <p style="font-size:11px;color:#64748B;margin:0;">&copy; 2026 LeadFlowX. AI-Powered B2B CRM.</p>
        </div>
      </div>
    `,
    text: `Welcome to LeadFlowX, ${name}! Your account is ready. Go to ${APP_URL}/dashboard to get started.`,
  };
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
