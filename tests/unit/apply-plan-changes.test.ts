import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-006 — the apply-plan-changes cron core. It flips
// scheduled "finish current plan first" switches once the window closes: for
// each due org set plan = pendingPlan, recompute limits, stamp a fresh window
// (or null for free), and clear pendingPlan. Not-due / no-pending orgs are never
// touched — those are excluded by findDue, and a null pendingPlan that slips
// through is skipped defensively.
//
// apply-plan-changes.ts imports ./prisma (reads DATABASE_URL at load); a dummy
// value is set before the dynamic import, plus ENCRYPTION_KEY defensively. The DB
// is injected, so no real prisma/DB work runs.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";
process.env.ENCRYPTION_KEY ||= "test-encryption-key-0123456789abcdef";

// Loose local signatures — the injectable-seam convention. The real module types
// db as PlanChangeDb; the test passes a recording fake typed as `any`.
let applyDuePlanChanges: (db?: unknown, now?: Date) => Promise<{ applied: number; orgIds: string[] }>;
let getPlanLimits: (plan: string, accountType: string) => { maxLeads: number; maxEmailAccounts: number; maxSubAccounts: number };
let computeSubscriptionEndsAt: (plan: string, from?: Date) => Date | null;

before(async () => {
  ({ applyDuePlanChanges } = await import("../../src/lib/apply-plan-changes.ts"));
  ({ getPlanLimits } = await import("../../src/lib/plan-limits.ts"));
  ({ computeSubscriptionEndsAt } = await import("../../src/lib/subscription-status.ts"));
});

const NOW = new Date("2026-06-15T12:00:00.000Z");

function makeDb(dueOrgs: Array<{ id: string; pendingPlan: string | null; accountType: string }>) {
  const writes: Array<{ id: string; data: any }> = [];
  const db = {
    findDue: async (_now: Date) => dueOrgs,
    apply: async (id: string, data: any) => {
      writes.push({ id, data });
    },
  };
  return { db, writes };
}

test("applies each due switch: sets plan, recomputes limits, stamps a fresh window, clears pendingPlan", async () => {
  const { db, writes } = makeDb([
    { id: "a", pendingPlan: "yearly", accountType: "organization" },
    { id: "b", pendingPlan: "free", accountType: "individual" },
  ]);

  const result = await applyDuePlanChanges(db, NOW);

  assert.deepEqual(result, { applied: 2, orgIds: ["a", "b"] });
  assert.equal(writes.length, 2);

  // Paid switch → fresh window + limits for the new plan.
  const yearlyLimits = getPlanLimits("yearly", "organization");
  assert.deepEqual(writes[0], {
    id: "a",
    data: {
      plan: "yearly",
      maxLeads: yearlyLimits.maxLeads,
      maxEmailAccounts: yearlyLimits.maxEmailAccounts,
      maxSubAccounts: yearlyLimits.maxSubAccounts,
      subscriptionEndsAt: computeSubscriptionEndsAt("yearly", NOW),
      pendingPlan: null,
    },
  });

  // Downgrade to free → null window + free limits.
  const freeLimits = getPlanLimits("free", "individual");
  assert.deepEqual(writes[1], {
    id: "b",
    data: {
      plan: "free",
      maxLeads: freeLimits.maxLeads,
      maxEmailAccounts: freeLimits.maxEmailAccounts,
      maxSubAccounts: freeLimits.maxSubAccounts,
      subscriptionEndsAt: null,
      pendingPlan: null,
    },
  });
});

test("a due row with a null pendingPlan is skipped, never written", async () => {
  const { db, writes } = makeDb([{ id: "x", pendingPlan: null, accountType: "organization" }]);

  const result = await applyDuePlanChanges(db, NOW);

  assert.deepEqual(result, { applied: 0, orgIds: [] });
  assert.equal(writes.length, 0);
});

test("no due switches → nothing applied", async () => {
  const { db, writes } = makeDb([]);

  const result = await applyDuePlanChanges(db, NOW);

  assert.deepEqual(result, { applied: 0, orgIds: [] });
  assert.equal(writes.length, 0);
});
