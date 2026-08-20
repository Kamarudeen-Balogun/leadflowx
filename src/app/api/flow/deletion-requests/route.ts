import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { checkRateLimit } from '@/lib/sanitize';

// ─── Account Deletion Requests — admin list ───────────────────────────────────
// Platform admins review the deletion-request queue here. Default view is the
// pending backlog; ?status= filters to a specific state (or ?status=all for the
// full history). Mirrors GET /api/feedback: admin-gated, newest first, capped.

const STATUSES = new Set(['pending', 'purging', 'approved', 'rejected', 'cancelled', 'failed']);

export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  // Generous per-admin throttle — the queue page reloads on mount + filter
  // change; guards against a client loop, not genuine review traffic.
  const limit = checkRateLimit(`deletion-list:${guard.auth.userId}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests — please slow down.' }, { status: 429 });
  }

  const status = request.nextUrl.searchParams.get('status') ?? 'pending';

  const where: Record<string, unknown> = {};
  if (status !== 'all') {
    if (!STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    where.status = status;
  }

  const items = await prisma.accountDeletionRequest.findMany({
    where,
    orderBy: { requestedAt: 'desc' },
    take: 500,
  });

  return NextResponse.json({ items, statuses: [...STATUSES] });
}
