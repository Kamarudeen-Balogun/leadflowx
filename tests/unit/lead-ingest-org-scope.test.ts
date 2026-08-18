import { test, before } from "node:test";
import assert from "node:assert/strict";

// Regression tests for SEC-003 — cross-tenant lead merge/overwrite/disclosure via
// the PUBLIC, UNAUTHENTICATED global webhook (POST /api/webhooks/lead).
//
// ingestLead() used to deduplicate by email GLOBALLY whenever no org was forced:
//     prisma.lead.findFirst({ where: { email } })   // ← no org scope
// Because Prisma bypasses RLS, that query spanned every tenant. So an attacker
// posting a victim's email to the open webhook would match the victim's lead in
// ANOTHER org and fall into the merge branch — overwriting the victim's fields
// (name/phone/company/…), appending sources, and disclosing the matched lead's id
// and merged data in the response. The fix resolves the target org from the
// payload FIRST, then ALWAYS scopes dedup to that org, so an ingest can only ever
// touch leads in the org its own payload resolves to.
//
// These tests exercise the extracted resolveOrgAndDedup() seam with an injected
// fake that models a real org-scoped query (email AND organizationId), proving the
// scoped lookup can never return another tenant's lead while legitimate same-org
// dedup, the forced-org path, and the company/fallback resolution all still work.
//
// lead-ingest.ts imports @/lib/prisma (reads DATABASE_URL at load); a dummy value
// is set before the dynamic import. ENCRYPTION_KEY is set defensively in case a
// future import-graph change pulls encryption.ts in (it hard-fails without a key
// since SEC-010) — resolveOrgAndDedup itself never encrypts anything.
process.env.DATABASE_URL ||= "postgresql://user:pass@localhost:5432/testdb";
process.env.ENCRYPTION_KEY ||= "test-encryption-key-0123456789abcdef";

type Lead = { id: string; email: string; organizationId: string };
type Org = { id: string; name?: string };

let resolveOrgAndDedup: (
  params: { email: string; company: string | null; forcedOrgId?: string },
  db?: unknown,
) => Promise<{ orgId: string; existing: Lead | null }>;

before(async () => {
  ({ resolveOrgAndDedup } = await import("../../src/lib/lead-ingest.ts"));
});

// A fake that satisfies the injectable OrgResolveDb shape and models a REAL
// database: lead.findFirst matches on every field in the `where` clause (so an
// org-scoped query returns null for a lead in a different org, exactly like
// Prisma). It records every call so tests can assert what actually ran.
function makeDb({
  leads = [] as Lead[],
  orgs = [] as Org[],
}: {
  leads?: Lead[];
  orgs?: Org[];
} = {}) {
  const calls = {
    orgFindFirst: [] as any[],
    orgCreate: [] as any[],
    leadFindFirst: [] as any[],
  };
  const db = {
    organization: {
      findFirst: async (args: any) => {
        calls.orgFindFirst.push(args);
        const where = args?.where ?? {};
        if (where.name !== undefined) {
          return orgs.find((o) => o.name === where.name) ?? null;
        }
        // orderBy createdAt asc → the oldest org is first in insertion order.
        return orgs[0] ?? null;
      },
      create: async (args: any) => {
        calls.orgCreate.push(args);
        const created: Org = { id: args.data.id ?? `org-created-${orgs.length}`, name: args.data.name };
        orgs.push(created);
        return created;
      },
    },
    lead: {
      findFirst: async (args: any) => {
        calls.leadFindFirst.push(args);
        const where = args?.where ?? {};
        return (
          leads.find(
            (l) =>
              l.email === where.email &&
              (where.organizationId === undefined || l.organizationId === where.organizationId),
          ) ?? null
        );
      },
    },
  };
  return { db, calls };
}

test("THE EXPLOIT: an unforced ingest never dedups into another tenant's lead by email", async () => {
  // Victim's lead lives in victim-org. The attacker posts the victim's email to
  // the open global webhook with their OWN company, resolving to attacker-org.
  const victim: Lead = { id: "victim-lead", email: "ceo@bigco.com", organizationId: "victim-org" };
  const { db, calls } = makeDb({
    leads: [victim],
    orgs: [{ id: "attacker-org", name: "Attacker Inc" }],
  });

  const { orgId, existing } = await resolveOrgAndDedup(
    { email: "ceo@bigco.com", company: "Attacker Inc", forcedOrgId: undefined },
    db,
  );

  // The org is resolved from the payload, and dedup finds NOTHING in it — so the
  // caller takes the create branch in its own org instead of merging into the
  // victim's lead in another tenant.
  assert.equal(orgId, "attacker-org");
  assert.equal(existing, null, "must NOT match the victim's lead in another org");

  // The dedup query is org-scoped — the whole fix. If this regresses to a bare
  // { email } lookup, the assertion fails.
  assert.equal(calls.leadFindFirst.length, 1);
  assert.deepEqual(calls.leadFindFirst[0].where, {
    email: "ceo@bigco.com",
    organizationId: "attacker-org",
  });

  // Sanity: the fake models a real DB — the OLD global query (email only) WOULD
  // have returned the victim, confirming org scoping is the only thing stopping
  // the cross-tenant merge.
  const leaked = await db.lead.findFirst({ where: { email: "ceo@bigco.com" } });
  assert.equal((leaked as Lead | null)?.id, "victim-lead");
});

test("legitimate same-org dedup still matches (no regression)", async () => {
  const { db, calls } = makeDb({
    leads: [{ id: "lead-1", email: "a@acme.com", organizationId: "acme-org" }],
    orgs: [{ id: "acme-org", name: "Acme" }],
  });

  const { orgId, existing } = await resolveOrgAndDedup(
    { email: "a@acme.com", company: "Acme", forcedOrgId: undefined },
    db,
  );

  assert.equal(orgId, "acme-org");
  assert.equal(existing?.id, "lead-1", "same-email lead in the resolved org must still merge");
  assert.deepEqual(calls.leadFindFirst[0].where, { email: "a@acme.com", organizationId: "acme-org" });
});

test("a forced org (capture form / per-org webhook) is pinned and never inferred from payload", async () => {
  const { db, calls } = makeDb({
    // A same-email lead exists in a DIFFERENT org; the forced org must ignore it.
    leads: [{ id: "other", email: "x@y.com", organizationId: "some-other-org" }],
    orgs: [{ id: "forced-org", name: "Forced" }],
  });

  const { orgId, existing } = await resolveOrgAndDedup(
    { email: "x@y.com", company: "A Company The Payload Claims", forcedOrgId: "forced-org" },
    db,
  );

  assert.equal(orgId, "forced-org");
  assert.equal(existing, null);
  // The payload company is NOT consulted when the org is forced.
  assert.equal(calls.orgFindFirst.length, 0, "forced org must not trigger any org lookup");
  assert.equal(calls.orgCreate.length, 0, "forced org must not create an org");
  assert.deepEqual(calls.leadFindFirst[0].where, { email: "x@y.com", organizationId: "forced-org" });
});

test("no company + no forced org falls back to the oldest org, still scoped", async () => {
  const { db, calls } = makeDb({
    leads: [{ id: "other", email: "z@z.com", organizationId: "some-other-org" }],
    orgs: [{ id: "oldest-org", name: "First" }],
  });

  const { orgId, existing } = await resolveOrgAndDedup(
    { email: "z@z.com", company: null, forcedOrgId: undefined },
    db,
  );

  assert.equal(orgId, "oldest-org");
  assert.equal(existing, null, "the fallback path is org-scoped too — no cross-tenant match");
  assert.deepEqual(calls.leadFindFirst[0].where, { email: "z@z.com", organizationId: "oldest-org" });
});

test("an unknown company creates its org, then dedups scoped to the new org", async () => {
  const { db, calls } = makeDb({
    leads: [{ id: "elsewhere", email: "new@startup.com", organizationId: "another-org" }],
    orgs: [], // no org matches the company name yet
  });

  const { orgId, existing } = await resolveOrgAndDedup(
    { email: "new@startup.com", company: "Brand New Co", forcedOrgId: undefined },
    db,
  );

  assert.equal(calls.orgCreate.length, 1, "unknown company must create its org");
  assert.equal(existing, null, "dedup is scoped to the freshly-created org, not global");
  // The dedup ran against exactly the org that was just created.
  assert.deepEqual(calls.leadFindFirst[0].where, { email: "new@startup.com", organizationId: orgId });
});
