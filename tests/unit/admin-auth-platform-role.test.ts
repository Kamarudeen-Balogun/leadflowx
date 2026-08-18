import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-001 — the org-level 'admin' membership role was
// treated as a PLATFORM admin, so any teammate an owner granted the ordinary
// per-workspace 'admin' role escalated to platform god-mode (rewrite lifecycle
// emails sent to every user, purge any account, read platform analytics, mint
// unlimited free credits).
//
// The fix splits the two namespaces: AuthContext now exposes `isPlatformAdmin`,
// derived from the PERSISTENT User.role (never the active-membership role), and
// requireAdmin() gates on THAT. requireAdmin() takes an injectable auth provider
// purely so its decision can be unit-tested without a live session.
//
// admin-auth.ts -> auth.ts imports @/lib/prisma, which reads DATABASE_URL at
// module load, so a dummy value is set before the dynamic import below.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";

type AuthCtx = {
  userId: string;
  organizationId: string;
  organizationName: string;
  userRole: string;
  isPlatformAdmin: boolean;
  userEmail: string;
  userName: string;
  userJobRole: string | null;
  homeOrganizationId: string;
};

type GuardResult =
  | { ok: true; auth: AuthCtx }
  | { ok: false; response: { status: number } };

let requireAdmin: (getAuth?: () => Promise<AuthCtx | null>) => Promise<GuardResult>;

function ctx(overrides: Partial<AuthCtx>): AuthCtx {
  return {
    userId: "u1",
    organizationId: "org1",
    organizationName: "Org",
    userRole: "member",
    isPlatformAdmin: false,
    userEmail: "u@example.com",
    userName: "U",
    userJobRole: null,
    homeOrganizationId: "org1",
    ...overrides,
  };
}

function status(result: GuardResult): number {
  assert.equal(result.ok, false, "expected the guard to deny access");
  return (result as { ok: false; response: { status: number } }).response.status;
}

before(async () => {
  ({ requireAdmin } = (await import("../../src/lib/admin-auth.ts")) as unknown as {
    requireAdmin: typeof requireAdmin;
  });
});

test("THE EXPLOIT: an org-scoped 'admin' membership is NOT a platform admin -> 403", async () => {
  // The vulnerable gate granted god-mode to userRole==='admin'. A teammate
  // invited as the ordinary org 'admin' role has userRole='admin' but
  // isPlatformAdmin=false, and must be refused.
  const result = await requireAdmin(async () => ctx({ userRole: "admin", isPlatformAdmin: false }));
  assert.equal(status(result), 403);
});

test("a real platform admin is allowed even when their active membership is 'owner'", async () => {
  // Secondary bug the fix also closes: a genuine platform admin (User.role=
  // 'admin') whose active membership is 'owner' resolved userRole='owner' and
  // was wrongly DENIED by the old `userRole === 'admin'` gate.
  const result = await requireAdmin(async () => ctx({ userRole: "owner", isPlatformAdmin: true }));
  assert.equal(result.ok, true);
});

test("a platform admin whose active membership is also 'admin' is allowed", async () => {
  const result = await requireAdmin(async () => ctx({ userRole: "admin", isPlatformAdmin: true }));
  assert.equal(result.ok, true);
});

test("no session -> 401", async () => {
  const result = await requireAdmin(async () => null);
  assert.equal(status(result), 401);
});

test("any non-platform-admin org role (owner/admin/member/viewer) is denied", async () => {
  for (const role of ["owner", "admin", "member", "viewer"]) {
    const result = await requireAdmin(async () => ctx({ userRole: role, isPlatformAdmin: false }));
    assert.equal(status(result), 403, `org role '${role}' must be denied when isPlatformAdmin is false`);
  }
});
