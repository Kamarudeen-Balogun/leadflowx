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
 * the sole-owner preflight is not clear. Runs the full ordered purge inside one
 * transaction, then removes the Supabase auth row.
 *
 * Safe to call when the user is already gone (no-op).
 */
export async function purgeAccount(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, organizationId: true },
  });
  if (!user) return; // already purged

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

  await prisma.$transaction(
    async (tx) => {
      for (const orgId of orderedOrgIds) {
        // 1. email_events (no org column) — before sent_emails, via trackingId.
        const sent = await tx.sentEmail.findMany({
          where: { organizationId: orgId },
          select: { trackingId: true },
        });
        const trackingIds = sent.map((s) => s.trackingId).filter(Boolean);
        if (trackingIds.length) {
          await tx.emailEvent.deleteMany({ where: { trackingId: { in: trackingIds } } });
        }

        // 2. leads — clears the RESTRICT edge; cascades events, agentActions,
        //    emailReplies, processQueue, workflowExecutions(+step execs/logs),
        //    leadTagRelations, leadActivities; SetNulls meetings/unsubscribes.
        await tx.lead.deleteMany({ where: { organizationId: orgId } });

        // 3. email sequences — cascades sequenceEmails (leads have no FK to them).
        await tx.emailSequence.deleteMany({ where: { organizationId: orgId } });

        // 4. bare-scalar org tables (no cascade reaches these) + campaigns
        //    (SetNull FK → would orphan). Order-independent.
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
        await tx.notification.deleteMany({ where: { organizationId: orgId } });
        await tx.approvalRequest.deleteMany({ where: { organizationId: orgId } });
        await tx.organizationSettings.deleteMany({ where: { organizationId: orgId } });
        await tx.businessProfile.deleteMany({ where: { organizationId: orgId } });
        await tx.adSession.deleteMany({ where: { organizationId: orgId } });
        await tx.teamInvite.deleteMany({ where: { organizationId: orgId } });
        await tx.feedback.deleteMany({ where: { organizationId: orgId } });
        await tx.campaign.deleteMany({ where: { organizationId: orgId } });

        // 5. the org — cascades customerStatus, leadTag, emailTemplate,
        //    socialAccount, workflow(+steps/execs), credit(+adCredit+
        //    creditConsumption), chatMessage(+reactions/receipts), orgMembership,
        //    and — for the home org — the user row itself (plus that user's
        //    memberships/chat in any surviving orgs).
        await tx.organization.delete({ where: { id: orgId } });
      }

      // Verification codes are keyed by email, not org — clear once.
      await tx.verificationCode.deleteMany({ where: { email } });
    },
    { timeout: 30_000, maxWait: 10_000 },
  );

  // After the DB purge commits, remove the Supabase auth.users row. The Prisma
  // purge already made the account non-functional (stateless session →
  // getAuthContext() returns null → 401 everywhere), so even if this fails we
  // never leave a *usable* ghost — only an orphaned auth row a cleanup script
  // can mop up. deleteUser returns { error } rather than throwing.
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
}
