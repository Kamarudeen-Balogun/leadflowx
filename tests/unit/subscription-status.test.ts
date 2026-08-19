import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isPaidPlanName,
  planDurationDays,
  computeSubscriptionEndsAt,
  subscriptionEnded,
  isPaidActive,
  daysLeft,
} from "../../src/lib/subscription-status.ts";

// Regression tests for SEC-006 — single source of truth for "is this org's
// subscription active, and should metered actions charge credits?".
//
// THE BUG: a paid plan (monthly/yearly) with subscriptionEndsAt == null was
// treated as "active, never charge" forever, and nothing ever set an expiry, so
// every self-assigned paid plan got unlimited free usage. The fix: null == lapsed
// (charge credits + show the platform mark), and every assignment stamps a date.

// Fixed clock so every relative date is deterministic.
const NOW = new Date("2026-06-15T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const future = (days: number) => new Date(NOW.getTime() + days * DAY_MS);
const past = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

// ── plan metadata ────────────────────────────────────────────────────────────

test("isPaidPlanName recognizes only monthly/yearly", () => {
  assert.equal(isPaidPlanName("monthly"), true);
  assert.equal(isPaidPlanName("yearly"), true);
  assert.equal(isPaidPlanName("free"), false);
  assert.equal(isPaidPlanName("enterprise"), false);
});

test("planDurationDays: monthly 30, yearly 365, everything else 0", () => {
  assert.equal(planDurationDays("monthly"), 30);
  assert.equal(planDurationDays("yearly"), 365);
  assert.equal(planDurationDays("free"), 0);
  assert.equal(planDurationDays("nonsense"), 0);
});

test("computeSubscriptionEndsAt stamps from+duration for paid, null for free", () => {
  assert.deepEqual(computeSubscriptionEndsAt("monthly", NOW), future(30));
  assert.deepEqual(computeSubscriptionEndsAt("yearly", NOW), future(365));
  assert.equal(computeSubscriptionEndsAt("free", NOW), null);
  assert.equal(computeSubscriptionEndsAt("bogus", NOW), null);
});

// ── subscriptionEnded — the credit gate decision ─────────────────────────────

test("subscriptionEnded: a null org is not ended (no org, nothing to charge)", () => {
  assert.equal(subscriptionEnded(null, NOW), false);
  assert.equal(subscriptionEnded(undefined, NOW), false);
});

test("subscriptionEnded (free): no trial → active; trial governs otherwise", () => {
  assert.equal(subscriptionEnded({ plan: "free" }, NOW), false);
  assert.equal(subscriptionEnded({ plan: "free", trialEndsAt: future(3) }, NOW), false);
  assert.equal(subscriptionEnded({ plan: "free", trialEndsAt: past(1) }, NOW), true);
});

test("subscriptionEnded (paid): future expiry active, past expiry lapsed", () => {
  assert.equal(subscriptionEnded({ plan: "monthly", subscriptionEndsAt: future(10) }, NOW), false);
  assert.equal(subscriptionEnded({ plan: "yearly", subscriptionEndsAt: future(100) }, NOW), false);
  assert.equal(subscriptionEnded({ plan: "monthly", subscriptionEndsAt: past(1) }, NOW), true);
});

test("THE FIX: a paid plan with NO expiry is lapsed (charge credits)", () => {
  assert.equal(subscriptionEnded({ plan: "monthly" }, NOW), true);
  assert.equal(subscriptionEnded({ plan: "monthly", subscriptionEndsAt: null }, NOW), true);
  assert.equal(subscriptionEnded({ plan: "yearly", subscriptionEndsAt: null }, NOW), true);
});

// ── isPaidActive — inverse for paid plans; drives branding-mark prominence ────

test("isPaidActive: only a paid plan with an unexpired date is active", () => {
  assert.equal(isPaidActive({ plan: "monthly", subscriptionEndsAt: future(5) }, NOW), true);
  assert.equal(isPaidActive({ plan: "yearly", subscriptionEndsAt: future(200) }, NOW), true);
  assert.equal(isPaidActive({ plan: "monthly", subscriptionEndsAt: past(1) }, NOW), false);
});

test("isPaidActive: free plans and paid+null are never active", () => {
  assert.equal(isPaidActive({ plan: "free" }, NOW), false);
  assert.equal(isPaidActive({ plan: "free", trialEndsAt: future(30) }, NOW), false);
  assert.equal(isPaidActive({ plan: "monthly" }, NOW), false);
  assert.equal(isPaidActive({ plan: "monthly", subscriptionEndsAt: null }, NOW), false);
  assert.equal(isPaidActive(null, NOW), false);
});

test("subscriptionEnded and isPaidActive are exact inverses for paid plans", () => {
  for (const endsAt of [future(10), past(3), null]) {
    const org = { plan: "monthly", subscriptionEndsAt: endsAt };
    assert.notEqual(subscriptionEnded(org, NOW), isPaidActive(org, NOW));
  }
});

// ── daysLeft ─────────────────────────────────────────────────────────────────

test("daysLeft: 0 for null/past, ceil of the remaining window otherwise", () => {
  assert.equal(daysLeft(null, NOW), 0);
  assert.equal(daysLeft(past(2), NOW), 0);
  assert.equal(daysLeft(future(10), NOW), 10);
  // A partial day rounds up — 9.5 days left still shows as 10.
  assert.equal(daysLeft(new Date(NOW.getTime() + 9.5 * DAY_MS), NOW), 10);
});
