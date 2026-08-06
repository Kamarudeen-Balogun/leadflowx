import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';
import { requireAdmin } from '@/lib/admin-auth';
import { sanitizePlainText, sanitizeTextArea, checkRateLimit } from '@/lib/sanitize';

// ─── Feedback / Contact Support API ──────────────────────────────────────────
// POST -> any signed-in user submits feedback from the in-app Contact Support
//         form. Stored in the `feedback` table; visible only to platform admins.
// GET  -> platform admins list submissions, optionally filtered by category and
//         status. There is no public/end-user read path — feedback is never
//         exposed back to the org that submitted it.

// The dropdown values the settings form offers. Anything else is rejected so a
// tampered client can't invent categories the admin dashboard won't group.
export const FEEDBACK_CATEGORIES = ['question', 'bug', 'feature', 'billing', 'feedback', 'other'] as const;
const CATEGORY_SET = new Set<string>(FEEDBACK_CATEGORIES);

const FEEDBACK_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
const STATUS_SET = new Set<string>(FEEDBACK_STATUSES);

const MAX_SUBJECT = 200;
const MAX_MESSAGE = 5000;

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Per-user throttle: a handful of submissions per minute is plenty for a
  // human filling in a support form; blocks a script hammering the endpoint.
  const limit = checkRateLimit(`feedback:${auth.userId}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests — please wait a moment and try again.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));

  const category = sanitizePlainText(String(body.category || 'other')).toLowerCase();
  if (!CATEGORY_SET.has(category)) {
    return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
  }

  const subject = sanitizePlainText(String(body.subject || '')).slice(0, MAX_SUBJECT).trim();
  const message = sanitizeTextArea(String(body.message || '')).slice(0, MAX_MESSAGE).trim();
  if (!subject || !message) {
    return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
  }

  const created = await prisma.feedback.create({
    data: {
      userId: auth.userId,
      organizationId: auth.organizationId,
      name: auth.userName || null,
      email: auth.userEmail,
      category,
      subject,
      message,
    },
    select: { id: true, createdAt: true },
  });

  return NextResponse.json({ success: true, id: created.id }, { status: 201 });
}

export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const params = request.nextUrl.searchParams;
  const category = params.get('category');
  const status = params.get('status');

  const where: Record<string, unknown> = {};
  if (category && CATEGORY_SET.has(category)) where.category = category;
  if (status && STATUS_SET.has(status)) where.status = status;

  const items = await prisma.feedback.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  return NextResponse.json({ items, categories: FEEDBACK_CATEGORIES, statuses: FEEDBACK_STATUSES });
}
