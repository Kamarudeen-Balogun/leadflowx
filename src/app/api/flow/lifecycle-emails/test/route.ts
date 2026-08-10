import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { renderTemplate } from '@/lib/email-template';
import { sendEmail, wrapLifecycleEmail } from '@/lib/email-service';
import { sanitizeEmail } from '@/lib/sanitize';

// Preview or send-test a lifecycle email variant with sample data, so an admin
// can see exactly what recipients get before activating it.
//
// POST { subject, body, action: 'preview' | 'send', toEmail? }
//   preview -> returns rendered { subject, html } (no email sent)
//   send    -> sends the rendered email to `toEmail` (any address the admin
//              controls), defaulting to the requesting admin's own address.

const SAMPLE_VARS = {
  name: 'Alex',
  leadsCreated: '42',
  daysSinceSignup: '9',
};

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const subjectRaw = String(body.subject || '').trim();
  const bodyRaw = String(body.body || '').trim();
  const action = body.action === 'send' ? 'send' : 'preview';

  if (!subjectRaw || !bodyRaw) {
    return NextResponse.json({ error: 'Subject and body are required' }, { status: 400 });
  }

  const subject = renderTemplate(subjectRaw, SAMPLE_VARS);
  const renderedBody = renderTemplate(bodyRaw, SAMPLE_VARS, { escapeValues: true });
  const html = wrapLifecycleEmail(renderedBody, subject);

  if (action === 'preview') {
    return NextResponse.json({ subject, html });
  }

  // action === 'send' — deliver a test to any address the admin provides
  // (so they can check rendering in a real inbox), defaulting to their own.
  const requested = body.toEmail ? sanitizeEmail(String(body.toEmail)) : '';
  if (body.toEmail && !requested) {
    return NextResponse.json({ error: 'Invalid test email address' }, { status: 400 });
  }
  const to = requested || guard.auth.userEmail;

  const result = await sendEmail({
    to,
    subject: `[TEST] ${subject}`,
    html,
    useContactEmail: true,
  });

  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Failed to send test email' }, { status: 502 });
  }
  return NextResponse.json({ success: true, sentTo: to });
}
