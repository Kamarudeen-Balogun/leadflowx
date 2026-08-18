import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-005 — cross-tenant IDOR in getAuditLogs().
//
// A caller-supplied `leadId` was queried against LeadActivity without scoping to
// the caller's organization. LeadActivity has no organizationId column and
// Prisma bypasses RLS, so any authenticated user could read another org's lead
// activity simply by supplying that org's leadId. The fix verifies lead
// ownership (scoped to organizationId) BEFORE reading any LeadActivity rows.
//
// audit.ts imports @/lib/prisma, which reads DATABASE_URL and constructs a
// PrismaClient at module load (it connects lazily, so a dummy URL is fine — and
// we inject a fake db regardless). DATABASE_URL must therefore be set before the
// module graph loads, hence the dynamic import in `before` rather than a hoisted
// static import.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";

let getAuditLogs: (params: {
  organizationId: string;
  leadId?: string;
  action?: string;
  limit?: number;
  offset?: number;
}, db?: unknown) => Promise<{ logs: unknown[]; total: number; hasMore: boolean }>;

before(async () => {
  ({ getAuditLogs } = await import("../../src/lib/audit.ts"));
});

// A fake that satisfies the injectable AuditLogsDb shape and records every call
// so tests can assert both the return value and which queries actually ran.
function makeDb({
  leadOwned,
  leadId = "lead-1",
  activities = [] as Array<Record<string, unknown>>,
}: {
  leadOwned: boolean;
  leadId?: string;
  activities?: Array<Record<string, unknown>>;
}) {
  const calls = {
    leadFindFirst: [] as any[],
    activityFindMany: [] as any[],
    activityCount: [] as any[],
  };
  const db = {
    lead: {
      findFirst: async (args: any) => {
        calls.leadFindFirst.push(args);
        return leadOwned ? { id: leadId } : null;
      },
      findMany: async () => [],
    },
    leadActivity: {
      findMany: async (args: any) => {
        calls.activityFindMany.push(args);
        return activities;
      },
      count: async (args: any) => {
        calls.activityCount.push(args);
        return activities.length;
      },
    },
  };
  return { db, calls };
}

test("THE EXPLOIT: a leadId from another org is denied and no activity is read", async () => {
  const { db, calls } = makeDb({ leadOwned: false, leadId: "victim-lead" });

  const result = await getAuditLogs(
    { organizationId: "attacker-org", leadId: "victim-lead" },
    db,
  );

  assert.deepEqual(result, { logs: [], total: 0, hasMore: false });
  // Ownership was checked, scoped to the caller's OWN organization...
  assert.equal(calls.leadFindFirst.length, 1);
  assert.deepEqual(calls.leadFindFirst[0].where, {
    id: "victim-lead",
    organizationId: "attacker-org",
  });
  // ...and the activity table was never touched for a lead we don't own.
  assert.equal(calls.activityFindMany.length, 0);
  assert.equal(calls.activityCount.length, 0);
});

test("a leadId owned by the caller's org returns its activities", async () => {
  const activities = [
    {
      id: "a1",
      type: "email_sent",
      leadId: "lead-1",
      title: "Email sent",
      createdAt: "2026-01-01",
    },
  ];
  const { db, calls } = makeDb({ leadOwned: true, leadId: "lead-1", activities });

  const result = await getAuditLogs(
    { organizationId: "org-1", leadId: "lead-1" },
    db,
  );

  assert.equal(calls.leadFindFirst.length, 1);
  assert.equal(calls.activityFindMany.length, 1);
  assert.deepEqual(calls.activityFindMany[0].where, { leadId: "lead-1" });
  assert.equal(result.total, 1);
  assert.equal(result.logs.length, 1);
  assert.equal((result.logs[0] as { action?: string }).action, "email_sent");
});

test("the action filter is applied only after the ownership check passes", async () => {
  const { db, calls } = makeDb({ leadOwned: true, leadId: "lead-1" });

  await getAuditLogs(
    { organizationId: "org-1", leadId: "lead-1", action: "email_sent" },
    db,
  );

  assert.equal(calls.leadFindFirst.length, 1);
  assert.deepEqual(calls.activityFindMany[0].where, {
    leadId: "lead-1",
    type: "email_sent",
  });
});
