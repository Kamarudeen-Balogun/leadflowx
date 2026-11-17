import { test, before } from "node:test";
import assert from "node:assert/strict";

// marketing-email.ts imports Prisma at module load. No database connection is
// made by these pure parser tests, but Prisma still requires a syntactically
// valid URL while constructing the client.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";

let parseMarketingControls: (
  rows: Array<{ key: string; value: string }>,
) => { globalEnabled: boolean; pausedSegments: string[] };

before(async () => {
  ({ parseMarketingControls } = await import("../../src/lib/marketing-email.ts"));
});

test("automated follow-ups default to paused when no admin setting exists", () => {
  assert.deepEqual(parseMarketingControls([]), {
    globalEnabled: false,
    pausedSegments: [],
  });
});

test("only an explicit true value enables automated follow-ups", () => {
  assert.equal(
    parseMarketingControls([{ key: "lifecycle_emails_enabled", value: "true" }]).globalEnabled,
    true,
  );
  assert.equal(
    parseMarketingControls([{ key: "lifecycle_emails_enabled", value: "false" }]).globalEnabled,
    false,
  );
  assert.equal(
    parseMarketingControls([{ key: "lifecycle_emails_enabled", value: "unexpected" }]).globalEnabled,
    false,
  );
});

test("per-segment pause settings remain available for admins", () => {
  assert.deepEqual(
    parseMarketingControls([
      { key: "lifecycle_emails_enabled", value: "true" },
      { key: "lifecycle_paused_segments", value: '["dormant","trial_expired"]' },
    ]),
    {
      globalEnabled: true,
      pausedSegments: ["dormant", "trial_expired"],
    },
  );
});

test("malformed segment settings do not crash the email scheduler", () => {
  assert.deepEqual(
    parseMarketingControls([
      { key: "lifecycle_emails_enabled", value: "true" },
      { key: "lifecycle_paused_segments", value: "not-json" },
    ]),
    { globalEnabled: true, pausedSegments: [] },
  );
});
