import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { sanitizeString, sanitizeTextArea } from '@/lib/sanitize';
import { sendEmail, feedbackReplyEmail } from '@/lib/email-service';

// ─── Single Feedback Item (admin only) ───────────────────────────────────────
// PATCH -> update status / remindAt / adminNotes
// POST  -> send a styled reply email back to the submitter (Resend, from the
//          contact address) and stamp repliedAt.

const FEEDBACK_STATUSES = new Set(['open', 'in_progress', 'resolved', 'closed']);
const MAX_NOTES = 5000;
const MAX_REPLY = 10_000;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await prisma.feedback.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data: Record<string, unknown> = {};

  if (body.status !== undefined) {
    const status = String(body.status);
    if (!FEEDBACK_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    data.status = status;
  }

  if (body.adminNotes !== undefined) {
    data.adminNotes = sanitizeTextArea(String(body.adminNotes)).slice(0, MAX_NOTES) || null;
  }

  if (body.remindAt !== undefined) {
    if (body.remindAt === null || body.remindAt === '') {
      data.remindAt = null;
    } else {
      const when = new Date(String(body.remindAt));
      if (isNaN(when.getTime())) {
        return NextResponse.json({ error: 'Invalid remindAt date' }, { status: 400 });
      }
      data.remindAt = when;
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const updated = await prisma.feedback.update({ where: { id }, data });
  return NextResponse.json({ item: updated });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await prisma.feedback.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const rawReply = String(body.reply || '').slice(0, MAX_REPLY).trim();
  if (!rawReply) {
    return NextResponse.json({ error: 'Reply body is required' }, { status: 400 });
  }

  // The reply is interpolated into HTML by feedbackReplyEmail, which does NOT
  // escape. Escape each line here (sanitizeString entity-escapes and strips
  // handler/scheme vectors) while preserving the admin's line breaks.
  const safeReply = rawReply
    .split('\n')
    .map((line) => sanitizeString(line))
    .join('\n');
  const safeSubject = sanitizeString(existing.subject);
  const safeName = existing.name ? sanitizeString(existing.name) : null;

  const email = feedbackReplyEmail(safeName, safeSubject, safeReply);
  const result = await sendEmail({ ...email, to: existing.email });
  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Failed to send reply' }, { status: 502 });
  }

  const updated = await prisma.feedback.update({
    where: { id },
    data: {
      repliedAt: new Date(),
      status: existing.status === 'open' ? 'in_progress' : existing.status,
    },
  });

  return NextResponse.json({ success: true, item: updated });
}
