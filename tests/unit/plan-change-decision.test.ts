import { test } from "node:test";
import assert from "node:assert/strict";

import {
  decidePlanChange,
  computeSubscriptionEndsAt,
} from "../../src/lib/subscription-status.ts";

// Regression tests for SEC-006 — the finish-vs-forfeit decision. An owner with
// paid runway who upgrades must NOT silently lose their remaining days: with
// runway and no chosen applyMode we return `requires_choice`; they then either
// schedule the switch for period end (keep the runway) or forfeit it now.

const NOW = new Date("2026-06-15T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const future = (days: number) => new Date(NOW.getTime() + days * DAY_MS);
const past = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

test("noop when the requested plan equals the current plan", () => {
  assert.deepEqual(
    decidePlanChange({ currentPlan: "monthly", requestedPlan: "monthly", subscriptionEndsAt: future(10), now: NOW }),
    { kind: "noop" },
  );
  // Even a same-plan request with no runway is a noop.
  assert.deepEqual(
    decidePlanChange({ currentPlan: "free", requestedPlan: "free", now: NOW }),
    { kind: "noop" },
  );
});

test("no runway (free) → immediate with a fresh window", () => {
  assert.deepEqual(
    decidePlanChange({ currentPlan: "free", requestedPlan: "monthly", now: NOW }),
    { kind: "immediate", newSubscriptionEndsAt: computeSubscriptionEndsAt("monthly", NOW) },
  );
});

test("no runway (lapsed or null paid) → immediate with a fresh window", () => {
  // Past-expiry paid plan re-subscribing.
  assert.deepEqual(
    decidePlanChange({ currentPlan: "monthly", requestedPlan: "yearly", subscriptionEndsAt: past(2), now: NOW }),
    { kind: "immediate", newSubscriptionEndsAt: computeSubscriptionEndsAt("yearly", NOW) },
  );
  // Legacy paid+null plan changing plans.
  assert.deepEqual(
    decidePlanChange({ currentPlan: "monthly", requestedPlan: "yearly", subscriptionEndsAt: null, now: NOW }),
    { kind: "immediate", newSubscriptionEndsAt: computeSubscriptionEndsAt("yearly", NOW) },
  );
});

test("runway + no applyMode → requires_choice with daysLeft and effectiveDate", () => {
  const endsAt = future(20);
  const decision = decidePlanChange({
    currentPlan: "monthly",
    requestedPlan: "yearly",
    subscriptionEndsAt: endsAt,
    now: NOW,
  });
  assert.equal(decision.kind, "requires_choice");
  assert.deepEqual(decision, {
    kind: "requires_choice",
    currentPlan: "monthly",
    requestedPlan: "yearly",
    daysLeft: 20,
    effectiveDate: endsAt,
  });
});

test("runway + at_period_end → scheduled; current plan stays, switch deferred to expiry", () => {
  const endsAt = future(20);
  assert.deepEqual(
    decidePlanChange({
      currentPlan: "monthly",
      requestedPlan: "yearly",
      subscriptionEndsAt: endsAt,
      applyMode: "at_period_end",
      now: NOW,
    }),
    { kind: "scheduled", pendingPlan: "yearly", effectiveDate: endsAt },
  );
});

test("runway + immediate (forfeit) → immediate with a fresh window now", () => {
  assert.deepEqual(
    decidePlanChange({
      currentPlan: "monthly",
      requestedPlan: "yearly",
      subscriptionEndsAt: future(20),
      applyMode: "immediate",
      now: NOW,
    }),
    { kind: "immediate", newSubscriptionEndsAt: computeSubscriptionEndsAt("yearly", NOW) },
  );
});

test("downgrade to free with runway still offers the choice / schedules to free", () => {
  const endsAt = future(15);
  assert.equal(
    decidePlanChange({ currentPlan: "yearly", requestedPlan: "free", subscriptionEndsAt: endsAt, now: NOW }).kind,
    "requires_choice",
  );
  assert.deepEqual(
    decidePlanChange({
      currentPlan: "yearly",
      requestedPlan: "free",
      subscriptionEndsAt: endsAt,
      applyMode: "at_period_end",
      now: NOW,
    }),
    { kind: "scheduled", pendingPlan: "free", effectiveDate: endsAt },
  );
});

test("a string subscriptionEndsAt is handled the same as a Date", () => {
  const endsAt = future(10);
  const decision = decidePlanChange({
    currentPlan: "monthly",
    requestedPlan: "yearly",
    subscriptionEndsAt: endsAt.toISOString(),
    now: NOW,
  });
  assert.equal(decision.kind, "requires_choice");
  if (decision.kind === "requires_choice") {
    assert.equal(decision.daysLeft, 10);
    assert.deepEqual(decision.effectiveDate, endsAt);
  }
});
