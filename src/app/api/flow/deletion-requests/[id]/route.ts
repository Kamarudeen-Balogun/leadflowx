import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { sanitizeString, sanitizePlainText, checkRateLimit } from '@/lib/sanitize';
import { sendEmail, accountDeletedEmail, deletionRejectedEmail } from '@/lib/email-service';
import { purgeAccount, getDeletionBlockers } from '@/lib/account-deletion';

// ─── Account Deletion Request — admin action (approve / reject) ───────────────
// POST { action: 'approve' | 'reject', note? } on a PENDING request.
//
//   approve → re-check the sole-owner block, then purgeAccount() (Postgres +
//             auth.users) and email the user that their account was deleted.
//             This is the ONLY place a purge is ever triggered.
//   reject  → mark rejected, optionally emailing the user the admin's note.
//
// Idempotent by construction: only a `pending` request can be actioned, so a
// double-submit hits the "not pending" guard.

const MAX_NOTE = 2000;

// The purge runs incrementally inside this route. Give it the Vercel Free-tier
// ceiling (60s) and budget ~45s of actual work per invocation, leaving headroom
// to persist state and respond. If an account is large enough to exceed one
// budget, purgeAccount returns { done: false } and the admin UI re-invokes to
// continue — no background worker or extra cron required.
export const maxDuration = 60;
const PURGE_BUDGET_MS = 45_000;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const adminId = guard.auth.userId;

  // Per-admin throttle on the mutation path — protects the expensive purge from
  // a runaway client loop or a scripted/compromised admin session. Generous for
  // genuine human review (one approve/reject at a time).
  const limit = checkRateLimit(`deletion-admin-action:${adminId}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many requests — please slow down.' }, { status: 429 });
  }

  const { id } = await params;
  const existing = await prisma.accountDeletionRequest.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const action = String(body.action || '');
  const rawNote = String(body.note || '').slice(0, MAX_NOTE).trim();
  // Stored note is rendered as text in the admin React UI → sanitizePlainText
  // (no HTML entity double-escaping). The emailed copy is escaped separately.
  const storedNote = rawNote ? sanitizePlainText(rawNote) : null;

  // Which prior states each action may act on. `approve` also resumes a purge
  // that was interrupted mid-run (`purging`); `reject` only touches an
  // untouched request. Anything else is already actioned.
  const actionable = action === 'approve' ? ['pending', 'purging'] : ['pending'];
  if (!actionable.includes(existing.status)) {
    return NextResponse.json({ error: 'This request has already been actioned' }, { status: 409 });
  }

  if (action === 'reject') {
    const updated = await prisma.accountDeletionRequest.update({
      where: { id },
      data: {
        status: 'rejected',
        reviewedBy: adminId,
        reviewedAt: new Date(),
        adminNote: storedNote,
      },
    });

    // Optional decline email. The note is interpolated into HTML by the
    // template, so escape it here (mirror feedbackReplyEmail), preserving lines.
    const safeNote = rawNote
      ? rawNote.split('\n').map((l) => sanitizeString(l)).join('\n')
      : undefined;
    await sendEmail({
      to: existing.email,
      ...deletionRejectedEmail(existing.name || undefined, safeNote),
    }).catch((e) => console.error('[account-deletion] rejection email failed:', e));

    return NextResponse.json({ item: updated });
  }

  if (action === 'approve') {
    // Re-check the sole-owner block at approval time — membership may have
    // changed since the request was filed.
    const blockers = await getDeletionBlockers(existing.userId);
    if (blockers.blocked) {
      return NextResponse.json({ blocked: true, workspaces: blockers.workspaces }, { status: 409 });
    }

    // If the account is already gone (e.g. purged by a prior run that failed
    // after the DB commit), just close out the request.
    const user = await prisma.user.findUnique({
      where: { id: existing.userId },
      select: { id: true },
    });
    if (!user) {
      const updated = await prisma.accountDeletionRequest.update({
        where: { id },
        data: {
          status: 'approved',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          adminNote: storedNote,
        },
      });
      return NextResponse.json({ item: updated, alreadyGone: true });
    }

    // Mark the request in-flight before any destructive work. On the first
    // approve (pending → purging) stamp the reviewer + approval time; on a
    // resume (already purging) leave those intact.
    if (existing.status === 'pending') {
      await prisma.accountDeletionRequest.update({
        where: { id },
        data: {
          status: 'purging',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          adminNote: storedNote,
        },
      });
    }

    // Run one budgeted burst. purgeAccount commits incrementally and returns
    // { done: false } if it stopped on the time budget (large account) — the UI
    // then re-POSTs to continue. A thrown error is a real failure, not a timeout.
    let done: boolean;
    try {
      ({ done } = await purgeAccount(existing.userId, { deadlineMs: Date.now() + PURGE_BUDGET_MS }));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[account-deletion] purge failed for ${existing.userId}: ${msg}`);
      await prisma.accountDeletionRequest.update({
        where: { id },
        data: {
          status: 'failed',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          adminNote: storedNote ? `${storedNote}\n\n[purge error] ${msg}` : `[purge error] ${msg}`,
        },
      });
      return NextResponse.json({ error: 'Purge failed', detail: msg }, { status: 500 });
    }

    // Budget hit with work remaining — stay `purging`, send no email. Everything
    // erased so far is durably committed; the caller resumes to finish.
    if (!done) {
      return NextResponse.json({ inProgress: true });
    }

    // Fully purged — record it (keeping the original reviewer + approval time set
    // at the pending → purging transition), then notify the user's email.
    const updated = await prisma.accountDeletionRequest.update({
      where: { id },
      data: {
        status: 'approved',
        ...(storedNote !== null ? { adminNote: storedNote } : {}),
      },
    });

    await sendEmail({
      to: existing.email,
      ...accountDeletedEmail(existing.name || undefined),
    }).catch((e) => console.error('[account-deletion] deleted-confirmation email failed:', e));

    return NextResponse.json({ item: updated });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
