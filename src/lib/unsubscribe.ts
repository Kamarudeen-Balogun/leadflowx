import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

// ─── Unsubscribe processing (shared by the public link + API) ────────────────
//
// Extracted from the route so the SEC-004 leadId-ownership check can be
// unit-tested with an injected fake. The unsubscribe endpoint is PUBLIC and
// UNAUTHENTICATED and Prisma bypasses RLS, so this app-code check is the only
// thing standing between a caller and another tenant's lead.

/** Structural view of the Prisma methods processUnsubscribe touches. */
type UnsubLead = {
  id: string;
  name: string;
  email: string;
  organizationId: string;
  unsubscribed: boolean;
};
type UnsubDb = {
  unsubscribe: {
    findFirst: (args: unknown) => Promise<{ id: string } | null>;
    create: (args: unknown) => Promise<unknown>;
  };
  lead: {
    findUnique: (args: unknown) => Promise<UnsubLead | null>;
    findFirst: (args: unknown) => Promise<UnsubLead | null>;
    update: (args: unknown) => Promise<unknown>;
  };
  emailSequence: { updateMany: (args: unknown) => Promise<unknown> };
  sequenceEmail: { updateMany: (args: unknown) => Promise<unknown> };
};
type UnsubDeps = { db: UnsubDb; notify: typeof createNotification };

export async function processUnsubscribe(
  email: string,
  leadId?: string | null,
  reason?: string | null,
  deps: UnsubDeps = { db: prisma as unknown as UnsubDb, notify: createNotification },
) {
  const { db, notify } = deps;

  const existing = await db.unsubscribe.findFirst({ where: { email } });
  if (existing) {
    return { status: "already_unsubscribed", email };
  }

  const resolvedLeadId = leadId || null;

  let affectedLeadName: string | null = null;
  let orgId: string | null = null;

  // SEC-004: only honor a caller-supplied leadId when it actually belongs to the
  // submitted email. Without this check an attacker could pass ANY lead id —
  // including another tenant's — and force that lead unsubscribed while
  // cancelling its live email sequences (a cross-tenant IDOR write / outreach
  // DoS). A mismatched or unknown id is ignored entirely; the email-owner lookup
  // below still unsubscribes the lead that truly owns `email`.
  let validatedLeadId: string | null = null;
  if (resolvedLeadId) {
    const lead = await db.lead.findUnique({ where: { id: resolvedLeadId } });
    if (lead && lead.email?.toLowerCase() === email.toLowerCase()) {
      validatedLeadId = resolvedLeadId;
      affectedLeadName = lead.name;
      orgId = lead.organizationId;

      await db.lead.update({
        where: { id: resolvedLeadId },
        data: { unsubscribed: true, unsubscribedAt: new Date() },
      });

      await db.emailSequence.updateMany({
        where: { leadId: resolvedLeadId, status: "active" },
        data: { status: "cancelled" },
      });

      await db.sequenceEmail.updateMany({
        where: {
          sequence: { leadId: resolvedLeadId },
          status: { in: ["draft", "ready", "scheduled"] },
        },
        data: { status: "cancelled" },
      });
    }
  }

  let affectedLeadId: string | null = validatedLeadId;

  const leadWithEmail = await db.lead.findFirst({ where: { email } });
  if (leadWithEmail) {
    orgId = orgId || leadWithEmail.organizationId;
    if (!leadWithEmail.unsubscribed) {
      affectedLeadId = affectedLeadId || leadWithEmail.id;
      affectedLeadName = affectedLeadName || leadWithEmail.name;

      await db.lead.update({
        where: { id: leadWithEmail.id },
        data: { unsubscribed: true, unsubscribedAt: new Date() },
      });

      await db.emailSequence.updateMany({
        where: { leadId: leadWithEmail.id, status: "active" },
        data: { status: "cancelled" },
      });

      await db.sequenceEmail.updateMany({
        where: {
          sequence: { leadId: leadWithEmail.id },
          status: { in: ["draft", "ready", "scheduled"] },
        },
        data: { status: "cancelled" },
      });
    }
  }

  // Record the unsubscribe, pinning it to the resolved org when known. Only a
  // VALIDATED leadId is persisted — never the caller-supplied one (SEC-004).
  await db.unsubscribe.create({
    data: {
      email,
      leadId: validatedLeadId,
      reason: reason || null,
      organizationId: orgId,
    },
  });

  // Create dashboard notification (only if we have a known org)
  if (orgId) {
    await notify({
      type: "unsubscribe",
      title: "Lead Unsubscribed",
      message: `${affectedLeadName || email} has unsubscribed from all emails. Review and delete lead if needed.`,
      leadId: affectedLeadId,
      organizationId: orgId,
      data: { email, reason: reason || null },
    });
  }

  return {
    status: "unsubscribed",
    email,
    message: "All automated emails have been stopped for this address",
  };
}
