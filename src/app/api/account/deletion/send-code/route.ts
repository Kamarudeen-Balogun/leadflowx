import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimitDistributed } from '@/lib/rate-limit';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, deleteAccountEmail } from '@/lib/email-service';
import { getDeletionBlockers } from '@/lib/account-deletion';

// ─── Account Deletion — Step 1: email the verification code ───────────────────
// Preflight for the two-step deletion-request flow. Refuses (no email) when the
// user is the sole owner of a shared workspace, or already has a pending
// request. Otherwise mails a 6-digit code the user re-enters to create the
// request. This does NOT delete anything — the request still has to be created
// (step 2) and then approved by a platform admin before any purge runs.

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Per-user throttle — a human requesting deletion clicks this a couple of
  // times at most; the 60s code cooldown is enforced separately below.
  // Distributed (Upstash) so the email-send limit holds across instances; this
  // route is low-QPS, so the round-trip cost is negligible.
  const limit = await checkRateLimitDistributed(`deletion-code:${auth.userId}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests — please wait a moment and try again.' },
      { status: 429 },
    );
  }

  // Sole-owner block: never let a user strand teammates in a shared workspace.
  const blockers = await getDeletionBlockers(auth.userId);
  if (blockers.blocked) {
    return NextResponse.json(
      { blocked: true, workspaces: blockers.workspaces },
      { status: 409 },
    );
  }

  // One active request at a time.
  const existing = await prisma.accountDeletionRequest.findFirst({
    where: { userId: auth.userId, status: 'pending' },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ pending: true }, { status: 409 });
  }

  const result = await createVerificationCode(auth.userEmail, 'account_deletion');
  if (!result.success) {
    // Cooldown / rate-limit from the verification layer.
    return NextResponse.json({ error: result.error }, { status: 429 });
  }

  await sendEmail({
    to: auth.userEmail,
    ...deleteAccountEmail(result.code!, auth.userName || undefined),
  });

  return NextResponse.json({ success: true });
}
