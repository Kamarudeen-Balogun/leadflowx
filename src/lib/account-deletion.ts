import { prisma } from '@/lib/prisma';
import { createAdminClient } from '@/lib/supabase/server';

// ─── Account Deletion Core ─────────────────────────────────────────────────────
// The complete, ordered purge of a user account and every row tied to it —
// Postgres (`public.*`) and the Supabase `auth.users` row — plus the sole-owner
// preflight that must pass before any purge runs.
//
// Deletion is admin-approved: these helpers are invoked ONLY from the admin
// approve route (never from a user-facing route). See the deletion-request
// queue for the request/review flow.
//
// Why this is subtle (schema facts, verified against prisma/schema.prisma):
//   • User.organizationId → Organization is a REQUIRED onDelete: Cascade FK, so
//     deleting the user *requires* deleting their home org (the org delete
//     cascades the user). The home org is therefore always purged.
//   • leads → organizations is the ONLY blocking (RESTRICT) edge into org tables:
//     a bare organization.delete() throws until leads are removed first.
//   • ~20 tables carry `organizationId` with NO foreign key (bare scalars) — a
//     cascade never touches them, so they must be deleted explicitly by org.
//     `email_events` has no org column and is reachable only via
//     `sent_emails.trackingId`. `campaigns` has an OPTIONAL (SetNull) org FK, so
//     a cascade would orphan them with a null org — they're deleted explicitly
//     too.

export interface BlockingWorkspace {
  id: string;
  name: string;
  memberCount: number;
}

export interface DeletionBlockers {
  blocked: boolean;
  workspaces: BlockingWorkspace[];
}

/**
 * Find every workspace where deleting this user would strand teammates — i.e.
 * the user is the `owner` and other members remain. Deletion must be refused
 * (and the user pointed at transfer-ownership) while any exist. The home org is
 * treated as owner-held even if its membership row is missing/misroled, because
 * deleting the user destroys it via the required Cascade FK.
 */
export async function getDeletionBlockers(userId: string): Promise<DeletionBlockers> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, organizationId: true },
  });
  if (!user) return { blocked: false, workspaces: [] };

  const ownedMemberships = await prisma.orgMembership.findMany({
    where: { userId, role: 'owner' },
    select: { organizationId: true, organization: { select: { id: true, name: true } } },
  });

  const orgs = new Map<string, string>(); // orgId -> name
  for (const m of ownedMemberships) {
    orgs.set(m.organizationId, m.organization?.name ?? 'your workspace');
  }
  // Defensive: always consider the home org owner-held.
  if (!orgs.has(user.organizationId)) {
    const home = await prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { id: true, name: true },
    });
    if (home) orgs.set(home.id, home.name);
  }

  const workspaces: BlockingWorkspace[] = [];
  for (const [id, name] of orgs) {
    const memberCount = await prisma.orgMembership.count({ where: { organizationId: id } });
    if (memberCount > 1) workspaces.push({ id, name, memberCount });
  }

  return { blocked: workspaces.length > 0, workspaces };
}

/**
 * Permanently delete the account and everything tied to it. Refuses (throws) if
 * the sole-owner preflight is not clear.
 *
 * Resumable + idempotent: rather than one all-or-nothing transaction, progress is
 * committed incrementally — the high-volume tables (leads, email events) in
 * id-chunks, then each org's remaining rows + the org row itself in a per-org
 * transaction. The home org (whose cascade removes the user row) is processed
 * LAST, so an interruption always leaves the user + deletion-request alive to
 * resume. Re-invoking continues where it stopped; `deleteMany` on already-gone
 * rows is a no-op.
 *
 * Pass `opts.deadlineMs` (an absolute `Date.now()`-based timestamp) to bound the
 * work: when the budget is exhausted the purge stops cleanly and returns
 * `{ done: false }`, having committed everything up to that point — the caller
 * re-invokes to finish. With no deadline it runs to completion. The Supabase
 * `auth.users` row is removed only once the Postgres purge is fully done.
 *
 * Safe to call when the user is already gone (`{ done: true }`, no-op).
 */
export async function purgeAccount(
  userId: string,
  opts?: { deadlineMs?: number },
): Promise<{ done: boolean }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, organizationId: true },
  });
  if (!user) return { done: true }; // already purged

  // Defense in depth: never strand a shared workspace, even if a caller skipped
  // the preflight.
  const blockers = await getDeletionBlockers(userId);
  if (blockers.blocked) {
    throw new Error(
      `Cannot purge: user is sole owner of shared workspace(s): ${blockers.workspaces
        .map((w) => w.name)
        .join(', ')}`,
    );
  }

  const homeOrgId = user.organizationId;
  const email = user.email;

  // Purge-org set = orgs where this user is the SOLE member. The home org is
  // always purged (required Cascade FK). Secondary orgs with other members
  // survive; the user's rows there fall away via the user cascade when the home
  // org is deleted.
  const memberships = await prisma.orgMembership.findMany({
    where: { userId },
    select: { organizationId: true },
  });
  const candidateOrgIds = new Set<string>([homeOrgId, ...memberships.map((m) => m.organizationId)]);

  const purgeOrgIds: string[] = [];
  for (const orgId of candidateOrgIds) {
    if (orgId === homeOrgId) continue; // home org handled separately (always purged, last)
    const memberCount = await prisma.orgMembership.count({ where: { organizationId: orgId } });
    if (memberCount <= 1) purgeOrgIds.push(orgId);
  }
  // Home org LAST: it cascades the user row, so keep the user alive while the
  // secondary solo orgs are cleaned.
  const orderedOrgIds = [...purgeOrgIds, homeOrgId];

  // Time budget: stop starting new work once the deadline passes, leaving all
  // committed progress intact for a later resume. No deadline ⇒ run fully.
  const overBudget = () => opts?.deadlineMs !== undefined && Date.now() >= opts.deadlineMs;
  const CHUNK = 500;

  // email_events (no org column) — reachable only via sent_emails.trackingId.
  // Deleted in id-chunks so each commit is durable. Returns false if the budget
  // ran out mid-org (caller stops and reports not-done).
  const deleteEmailEventsForOrg = async (orgId: string): Promise<boolean> => {
    const sent = await prisma.sentEmail.findMany({
      where: { organizationId: orgId },
      select: { trackingId: true },
    });
    const trackingIds = sent.map((s) => s.trackingId).filter(Boolean) as string[];
    if (trackingIds.length === 0) return true;
    for (;;) {
      if (overBudget()) return false;
      const batch = await prisma.emailEvent.findMany({
        where: { trackingId: { in: trackingIds } },
        select: { id: true },
        take: CHUNK,
      });
      if (batch.length === 0) return true;
      await prisma.emailEvent.deleteMany({ where: { id: { in: batch.map((b) => b.id) } } });
    }
  };

  // leads — clears the only RESTRICT edge into org tables; cascades events,
  // agentActions, emailReplies, processQueue, workflowExecutions(+step execs/logs),
  // leadTagRelations, leadActivities; SetNulls meetings/unsubscribes. Chunked so a
  // kill loses at most one in-flight batch.
  const deleteLeadsForOrg = async (orgId: string): Promise<boolean> => {
    for (;;) {
      if (overBudget()) return false;
      const batch = await prisma.lead.findMany({
        where: { organizationId: orgId },
        select: { id: true },
        take: CHUNK,
      });
      if (batch.length === 0) return true;
      await prisma.lead.deleteMany({ where: { id: { in: batch.map((b) => b.id) } } });
    }
  };

  for (const orgId of orderedOrgIds) {
    if (overBudget()) return { done: false };

    // 1. high-volume tables first, in durable chunks (outside the org tx).
    if (!(await deleteEmailEventsForOrg(orgId))) return { done: false };
    if (!(await deleteLeadsForOrg(orgId))) return { done: false };

    if (overBudget()) return { done: false };

    // 2. this org's remaining rows + the org row itself, atomically. Leads (the
    //    RESTRICT edge) are gone by now, so organization.delete succeeds.
    await prisma.$transaction(
      async (tx) => {
        // email sequences — cascades sequenceEmails (leads have no FK to them).
        await tx.emailSequence.deleteMany({ where: { organizationId: orgId } });

        // bare-scalar org tables (no cascade reaches these) + campaigns (SetNull
        // FK → would orphan). Order-independent.
        await tx.duplicateLead.deleteMany({ where: { organizationId: orgId } });
        await tx.agentConfig.deleteMany({ where: { organizationId: orgId } });
        await tx.sentEmail.deleteMany({ where: { organizationId: orgId } });
        await tx.usageEvent.deleteMany({ where: { organizationId: orgId } });
        await tx.leadForm.deleteMany({ where: { organizationId: orgId } });
        await tx.meeting.deleteMany({ where: { organizationId: orgId } });
        await tx.bookingProfile.deleteMany({ where: { organizationId: orgId } });
        await tx.emailAccount.deleteMany({ where: { organizationId: orgId } });
        await tx.calendarAccount.deleteMany({ where: { organizationId: orgId } });
        await tx.unsubscribe.deleteMany({ where: { organizationId: orgId } });
        await tx.appSettings.deleteMany({ where: { organizationId: orgId } });
        await tx.webhookEndpoint.deleteMany({ where: { organizationId: orgId } });
        await tx.aiProvider.deleteMany({ where: { organizationId: orgId } });
        await tx.notification.deleteMany({ where: { organizationId: orgId } });
        await tx.approvalRequest.deleteMany({ where: { organizationId: orgId } });
        await tx.organizationSettings.deleteMany({ where: { organizationId: orgId } });
        await tx.businessProfile.deleteMany({ where: { organizationId: orgId } });
        await tx.adSession.deleteMany({ where: { organizationId: orgId } });
        await tx.teamInvite.deleteMany({ where: { organizationId: orgId } });
        await tx.feedback.deleteMany({ where: { organizationId: orgId } });
        await tx.campaign.deleteMany({ where: { organizationId: orgId } });

        // the org — cascades customerStatus, leadTag, emailTemplate, socialAccount,
        // workflow(+steps/execs), credit(+adCredit+creditConsumption), chatMessage
        // (+reactions/receipts), orgMembership, and — for the home org — the user
        // row itself (plus that user's memberships/chat in any surviving orgs).
        await tx.organization.delete({ where: { id: orgId } });
      },
      { timeout: 25_000, maxWait: 10_000 },
    );
  }

  // Fully purged (user row gone via the home-org cascade). Clear the email-keyed
  // verification codes, then remove the Supabase auth row — only now that the
  // Postgres purge is complete.
  await prisma.verificationCode.deleteMany({ where: { email } });

  // The Prisma purge already made the account non-functional (stateless session →
  // getAuthContext() returns null → 401 everywhere), so even if this fails we
  // never leave a *usable* ghost — only an orphaned auth row a cleanup script can
  // mop up. deleteUser returns { error } rather than throwing.
  try {
    const admin = await createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      console.error(`[account-deletion] auth.users orphan for ${userId}: ${error.message}`);
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[account-deletion] auth.users orphan for ${userId}: ${msg}`);
  }

  return { done: true };
}
