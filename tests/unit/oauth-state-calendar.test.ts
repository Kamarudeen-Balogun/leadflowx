import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-002 — unsigned, non-session-bound OAuth state for the
// Google Calendar connect flow.
//
// getCalendarAuthUrl() used to put base64url(JSON({o,u})) in the OAuth `state`.
// Google echoes state back verbatim, and the callback trusted it, so an attacker
// could mint a state for their OWN org and trick a victim into completing consent
// — silently linking the victim's calendar into the attacker's workspace (OAuth
// login-CSRF). The fix mints a signed, time-boxed, session-bound state via the
// shared signOAuthState(), verified by resolveConnectState() at the callback.
//
// These tests prove (1) the calendar auth URL now carries a signed state that the
// shared verifier accepts, (2) the OLD unsigned format is now rejected, and
// (3) tampering / a wrong signing key are rejected. They exercise sign/verify
// only — resolveConnectState()'s live-session binding needs a real request and is
// covered where getAuthContext runs.
//
// google-calendar.ts imports @/lib/prisma (reads DATABASE_URL at load) and
// signOAuthState reads API_SECRET, so both are set before the dynamic import.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";
process.env.API_SECRET ||= "test-oauth-state-secret-key-1234567890";
// encryption.ts (pulled in transitively via google-calendar.ts) now hard-fails
// at module load without a valid key (SEC-010), so set a dummy 32+ char key.
process.env.ENCRYPTION_KEY ||= "test-encryption-key-0123456789abcdef";

let getCalendarAuthUrl: (o: string, u: string, origin?: string) => string;
let signOAuthState: (o: string, u: string) => string;
let readOAuthState: (
  s: string | null | undefined,
) => { organizationId: string; userId: string } | null;

before(async () => {
  ({ getCalendarAuthUrl } = await import("../../src/lib/google-calendar.ts"));
  ({ signOAuthState, readOAuthState } = await import("../../src/lib/oauth-state.ts"));
});

test("getCalendarAuthUrl emits a signed state the shared verifier accepts", () => {
  const url = getCalendarAuthUrl("org-1", "user-1", "https://app.example.com");
  const state = new URL(url).searchParams.get("state");

  assert.ok(state, "auth URL must carry a state param");
  // Signed states are `payload.signature` — the old format was a bare base64url
  // blob with no dot.
  assert.ok(state!.includes("."), "state must be a signed <payload>.<sig> token");

  const decoded = readOAuthState(state);
  assert.deepEqual(decoded, { organizationId: "org-1", userId: "user-1" });
});

test("THE EXPLOIT: the legacy unsigned state format is rejected", () => {
  // Exactly what the vulnerable code produced/accepted: base64url(JSON({o,u}))
  // with no signature. An attacker could hand-craft this for any org.
  const forged = Buffer.from(
    JSON.stringify({ o: "victim-org", u: "victim-user" }),
    "utf-8",
  ).toString("base64url");

  assert.equal(readOAuthState(forged), null);
});

test("a tampered signed state is rejected", () => {
  const good = signOAuthState("org-1", "user-1");
  const dot = good.indexOf(".");
  const payload = good.slice(0, dot);
  const sig = good.slice(dot + 1);

  // Flip a character in the payload (keeps the shape, breaks the signature).
  const tamperedPayload = `${payload.slice(0, -1)}${payload.slice(-1) === "A" ? "B" : "A"}.${sig}`;
  assert.equal(readOAuthState(tamperedPayload), null);

  // Flip a character in the signature.
  const tamperedSig = `${payload}.${sig.slice(0, -1)}${sig.slice(-1) === "a" ? "b" : "a"}`;
  assert.equal(readOAuthState(tamperedSig), null);
});

test("a state signed with a different secret is rejected (attacker can't forge)", () => {
  const original = process.env.API_SECRET;
  process.env.API_SECRET = "an-attacker-who-does-not-know-the-real-secret";
  const forged = signOAuthState("victim-org", "victim-user");
  process.env.API_SECRET = original;

  assert.equal(readOAuthState(forged), null);
});
