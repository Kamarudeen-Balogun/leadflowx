import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-004 — cross-tenant IDOR write via the PUBLIC,
// UNAUTHENTICATED unsubscribe endpoint (POST/GET /api/unsubscribe).
//
// processUnsubscribe() used to act on ANY caller-supplied leadId without checking
// that the lead's email matched the submitted email:
//     const lead = await prisma.lead.findUnique({ where: { id: resolvedLeadId } })
//     ...lead.update({ unsubscribed: true }); emailSequence.updateMany(...cancelled)
// Because Prisma bypasses RLS, an attacker could POST { email: "me@evil.com",
// leadId: "<victim's-lead-id>" } and force ANOTHER tenant's lead unsubscribed
// while cancelling its live email sequences — a cross-tenant write / outreach DoS
// — and the attacker-controlled id was even persisted on the Unsubscribe row.
//
// The fix only honors a supplied leadId when the fetched lead's email matches the
// submitted email (case-insensitive); a mismatched/unknown id is ignored, and only
// a VALIDATED id is ever persisted. The public one-click link (?email=&leadId=)
// is unchanged for legitimate use, where the id always belongs to the email.
//
// unsubscribe.ts imports @/lib/prisma (reads DATABASE_URL at load) and
// @/lib/notifications; a dummy DATABASE_URL is set before the dynamic import, and
// ENCRYPTION_KEY defensively (the notifications graph may pull encryption.ts, which
// hard-fails without a key since SEC-010). notify is injected, so no real
// notification/DB work runs.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";
process.env.ENCRYPTION_KEY ||= "test-encryption-key-0123456789abcdef";

type Lead = {
  id: string;
  name: string;
  email: string;
  organizationId: string;
  unsubscribed: boolean;
};

let processUnsubscribe: (
  email: string,
  leadId?: string | null,
  reason?: string | null,
  deps?: unknown,
) => Promise<{ status: string; email: string; message?: string }>;

before(async () => {
  ({ processUnsubscribe } = await import("../../src/lib/unsubscribe.ts"));
});

// A fake modeling a real store: lead.update mutates the in-memory row (so the
// email-owner block sees the already-unsubscribed state, exactly like Prisma),
// and every write is recorded for assertion.
function makeDeps({
  unsubscribes = [] as Array<{ id: string; email: string }>,
  leads = [] as Lead[],
} = {}) {
  const calls = {
    leadUpdate: [] as any[],
    emailSeqUpdateMany: [] as any[],
    seqEmailUpdateMany: [] as any[],
    unsubCreate: [] as any[],
    notify: [] as any[],
  };
  const db = {
    unsubscribe: {
      findFirst: async (args: any) =>
        unsubscribes.find((u) => u.email === args.where.email) ?? null,
      create: async (args: any) => {
        calls.unsubCreate.push(args);
        return {};
      },
    },
    lead: {
      findUnique: async (args: any) => leads.find((l) => l.id === args.where.id) ?? null,
      findFirst: async (args: any) => leads.find((l) => l.email === args.where.email) ?? null,
      update: async (args: any) => {
        calls.leadUpdate.push(args);
        const l = leads.find((x) => x.id === args.where.id);
        if (l && typeof args.data.unsubscribed === "boolean") l.unsubscribed = args.data.unsubscribed;
        return {};
      },
    },
    emailSequence: {
      updateMany: async (args: any) => {
        calls.emailSeqUpdateMany.push(args);
        return {};
      },
    },
    sequenceEmail: {
      updateMany: async (args: any) => {
        calls.seqEmailUpdateMany.push(args);
        return {};
      },
    },
  };
  const notify = async (args: any) => {
    calls.notify.push(args);
  };
  return { db, notify, calls, leads };
}

test("THE EXPLOIT: a leadId that doesn't own the submitted email never touches that lead", async () => {
  const { db, notify, calls, leads } = makeDeps({
    leads: [
      { id: "victim-lead", name: "Victim", email: "victim@bigco.com", organizationId: "victim-org", unsubscribed: false },
      { id: "attacker-lead", name: "Attacker", email: "me@evil.com", organizationId: "attacker-org", unsubscribed: false },
    ],
  });

  // Attacker submits their OWN email but targets the victim's lead id.
  const result = await processUnsubscribe("me@evil.com", "victim-lead", null, { db, notify });

  assert.equal(result.status, "unsubscribed");

  // The victim's lead was NEVER modified...
  assert.equal(leads.find((l) => l.id === "victim-lead")!.unsubscribed, false);
  // ...and no write of any kind targeted it.
  const touchedVictim = [
    ...calls.leadUpdate,
    ...calls.emailSeqUpdateMany,
    ...calls.seqEmailUpdateMany,
  ].some((c) => c.where?.id === "victim-lead" || c.where?.leadId === "victim-lead");
  assert.equal(touchedVictim, false, "no write may target the mismatched (victim) lead");

  // Only the attacker's OWN lead (owner of the submitted email) was unsubscribed.
  assert.equal(calls.leadUpdate.length, 1);
  assert.equal(calls.leadUpdate[0].where.id, "attacker-lead");

  // The mismatched id is NOT persisted on the Unsubscribe row.
  assert.equal(calls.unsubCreate.length, 1);
  assert.equal(calls.unsubCreate[0].data.leadId, null);
  assert.equal(calls.unsubCreate[0].data.organizationId, "attacker-org");
});

test("THE EXPLOIT (no attacker lead): a bare victim leadId is ignored and never persisted", async () => {
  const { db, notify, calls, leads } = makeDeps({
    leads: [
      { id: "victim-lead", name: "Victim", email: "victim@bigco.com", organizationId: "victim-org", unsubscribed: false },
    ],
  });

  // Attacker's email owns no lead at all — the victim lead must still be untouched.
  const result = await processUnsubscribe("nobody@evil.com", "victim-lead", null, { db, notify });

  assert.equal(result.status, "unsubscribed");
  assert.equal(leads.find((l) => l.id === "victim-lead")!.unsubscribed, false);
  assert.equal(calls.leadUpdate.length, 0, "no lead was owned by the email → nothing unsubscribed");
  assert.equal(calls.emailSeqUpdateMany.length, 0);
  assert.equal(calls.seqEmailUpdateMany.length, 0);
  assert.equal(calls.unsubCreate[0].data.leadId, null, "mismatched id must not be recorded");
  assert.equal(calls.unsubCreate[0].data.organizationId, null);
  assert.equal(calls.notify.length, 0, "no known org → no notification");
});

test("a legitimate one-click link (leadId owns the email) is honored", async () => {
  const { db, notify, calls, leads } = makeDeps({
    leads: [
      { id: "lead-1", name: "Real", email: "real@user.com", organizationId: "org-1", unsubscribed: false },
    ],
  });

  const result = await processUnsubscribe("real@user.com", "lead-1", "too many emails", { db, notify });

  assert.equal(result.status, "unsubscribed");
  assert.equal(leads.find((l) => l.id === "lead-1")!.unsubscribed, true);
  // Unsubscribed once (the email-owner block skips the already-unsubscribed row).
  assert.equal(calls.leadUpdate.length, 1);
  assert.equal(calls.leadUpdate[0].where.id, "lead-1");
  assert.equal(calls.emailSeqUpdateMany[0].where.leadId, "lead-1");
  assert.equal(calls.seqEmailUpdateMany[0].where.sequence.leadId, "lead-1");
  // The validated id IS persisted, org pinned, notification fired.
  assert.equal(calls.unsubCreate[0].data.leadId, "lead-1");
  assert.equal(calls.unsubCreate[0].data.organizationId, "org-1");
  assert.equal(calls.notify.length, 1);
});

test("no leadId supplied: the email-owner lookup still unsubscribes (unchanged behavior)", async () => {
  const { db, notify, calls, leads } = makeDeps({
    leads: [
      { id: "owner-lead", name: "Owner", email: "owner@co.com", organizationId: "org-9", unsubscribed: false },
    ],
  });

  const result = await processUnsubscribe("owner@co.com", null, null, { db, notify });

  assert.equal(result.status, "unsubscribed");
  assert.equal(leads.find((l) => l.id === "owner-lead")!.unsubscribed, true);
  assert.equal(calls.leadUpdate.length, 1);
  assert.equal(calls.leadUpdate[0].where.id, "owner-lead");
  // No leadId was supplied, so none is recorded — matches the pre-fix behavior.
  assert.equal(calls.unsubCreate[0].data.leadId, null);
  assert.equal(calls.unsubCreate[0].data.organizationId, "org-9");
});

test("an already-unsubscribed email short-circuits without touching any lead", async () => {
  const { db, notify, calls } = makeDeps({
    unsubscribes: [{ id: "u1", email: "done@x.com" }],
    leads: [
      { id: "victim-lead", name: "Victim", email: "victim@bigco.com", organizationId: "victim-org", unsubscribed: false },
    ],
  });

  const result = await processUnsubscribe("done@x.com", "victim-lead", null, { db, notify });

  assert.equal(result.status, "already_unsubscribed");
  assert.equal(calls.leadUpdate.length, 0);
  assert.equal(calls.unsubCreate.length, 0);
});
