import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, sanitizePlainText } from '@/lib/sanitize';
import { checkRateLimitDistributed } from '@/lib/rate-limit';
import { verifyCode } from '@/lib/verification';
import { getDeletionBlockers } from '@/lib/account-deletion';

// ─── Account Deletion — request lifecycle (user side) ─────────────────────────
// POST   — step 2: verify the emailed code and create a PENDING request that
//          lands in the platform-admin approval queue. No purge happens here;
//          the account stays fully usable until an admin approves.
// GET    — the caller's current pending request (or null) so Settings + the
//          in-app banner can render the pending state.
// DELETE — withdraw the caller's pending request (cancel).
//
// Nothing here is irreversible. The actual erasure runs only from the admin
// approve route (`/api/flow/deletion-requests/[id]`).

const MAX_REASON = 1000;

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Sensitive, low-QPS write in the code flow → distributed limit (Upstash),
  // so verify-and-create is throttled accurately across instances.
  const limit = await checkRateLimitDistributed(`deletion-request:${auth.userId}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests — please wait a moment and try again.' },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const code = String(body.code || '').trim();
  const reason = body.reason
    ? sanitizePlainText(String(body.reason)).slice(0, MAX_REASON)
    : null;

  if (!code) {
    return NextResponse.json({ error: 'Verification code is required' }, { status: 400 });
  }

  const verified = await verifyCode(auth.userEmail, code, 'account_deletion');
  if (!verified.success) {
    return NextResponse.json({ error: verified.error || 'Invalid verification code' }, { status: 400 });
  }

  // Re-check the sole-owner block — membership could have shifted between
  // send-code and here.
  const blockers = await getDeletionBlockers(auth.userId);
  if (blockers.blocked) {
    return NextResponse.json({ blocked: true, workspaces: blockers.workspaces }, { status: 409 });
  }

  // One active request at a time (history rows for prior cancelled/rejected
  // requests are allowed to accumulate).
  const existing = await prisma.accountDeletionRequest.findFirst({
    where: { userId: auth.userId, status: 'pending' },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ pending: true }, { status: 409 });
  }

  await prisma.accountDeletionRequest.create({
    data: {
      userId: auth.userId,
      email: auth.userEmail,
      name: auth.userName || null,
      homeOrgId: auth.homeOrganizationId,
      reason,
      status: 'pending',
      blockers: blockers as unknown as object, // informational snapshot (non-blocking here)
    },
  });

  return NextResponse.json({ requested: true });
}

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Light throttle — the Settings card polls this on mount; generous for a human.
  const limit = checkRateLimit(`deletion-get:${auth.userId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests — please slow down.' }, { status: 429 });
  }

  const pending = await prisma.accountDeletionRequest.findFirst({
    where: { userId: auth.userId, status: 'pending' },
    orderBy: { requestedAt: 'desc' },
    select: { id: true, status: true, reason: true, requestedAt: true },
  });

  return NextResponse.json({ pending });
}

export async function DELETE() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const limit = checkRateLimit(`deletion-cancel:${auth.userId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests — please slow down.' }, { status: 429 });
  }

  const result = await prisma.accountDeletionRequest.updateMany({
    where: { userId: auth.userId, status: 'pending' },
    data: { status: 'cancelled', reviewedAt: new Date() },
  });

  return NextResponse.json({ cancelled: result.count });
}
