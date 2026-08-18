import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CREDIT_COSTS,
  resolveCreditsToConsume,
} from "../../src/lib/credit-costs.ts";

// Regression tests for SEC-007 — negative-credit minting via PATCH /api/credits.
// A negative override flowed into a Prisma `{ decrement }`, which ADDS credits.

test("uses the table cost when no override is supplied", () => {
  assert.equal(resolveCreditsToConsume("SEND_EMAIL"), CREDIT_COSTS.SEND_EMAIL);
  assert.equal(resolveCreditsToConsume("BULK_ENRICH"), 50);
});

test("unknown action with no override resolves to 0 (caller rejects)", () => {
  assert.equal(resolveCreditsToConsume("NOPE_NOT_REAL"), 0);
});

test("accepts a valid positive integer override", () => {
  assert.equal(resolveCreditsToConsume("SEND_EMAIL", 5), 5);
  assert.equal(resolveCreditsToConsume("ANY", 1), 1);
});

test("null / undefined override falls back to the table cost", () => {
  assert.equal(resolveCreditsToConsume("SEND_EMAIL", undefined), CREDIT_COSTS.SEND_EMAIL);
  assert.equal(resolveCreditsToConsume("SEND_EMAIL", null), CREDIT_COSTS.SEND_EMAIL);
});

test("THE EXPLOIT: a negative override is rejected, never returned", () => {
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", -100000), /positive integer/);
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", -1), /positive integer/);
});

test("zero, fractional, NaN, Infinity, and string overrides are rejected", () => {
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", 0), /positive integer/);
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", 2.5), /positive integer/);
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", Number.NaN), /positive integer/);
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", Number.POSITIVE_INFINITY), /positive integer/);
  // @ts-expect-error — intentionally passing a wrong type to prove it's rejected
  assert.throws(() => resolveCreditsToConsume("SEND_EMAIL", "10"), /positive integer/);
});
