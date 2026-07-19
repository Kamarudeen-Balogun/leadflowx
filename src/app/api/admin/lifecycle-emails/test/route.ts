import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { renderTemplate } from '@/lib/email-template';
import { sendEmail, wrapLifecycleEmail } from '@/lib/email-service';

// Preview or send-test a lifecycle email variant with sample data, so an admin
// can see exactly what recipients get before activating it.
//
// POST { subject, body, action: 'preview' | 'send' }
//   preview -> returns rendered { subject, html } (no email sent)
//   send    -> sends the rendered email to the requesting admin's own address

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

  // action === 'send' — deliver a test to the admin's own inbox.
  const result = await sendEmail({
    to: guard.auth.userEmail,
    subject: `[TEST] ${subject}`,
    html,
    useContactEmail: true,
  });

  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Failed to send test email' }, { status: 502 });
  }
  return NextResponse.json({ success: true, sentTo: guard.auth.userEmail });
}
