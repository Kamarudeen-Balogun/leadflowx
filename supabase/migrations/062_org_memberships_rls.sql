-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Multi-workspace: org_memberships RLS + grants
-- ───────────────────────────────────────────────────────────────────────────────
-- Batch 2 adds public.org_memberships (Prisma OrgMembership). Bring it in line
-- with the rest of the schema:
--   • service_role gets full access (server-side key; see 059). The db push ran
--     as postgres, and 059's DEFAULT PRIVILEGES should have covered it, but we
--     grant explicitly here so this migration is self-sufficient on db reset.
--   • RLS ON with NO anon/authenticated policies (see 060). App access is
--     server-side only (Prisma as postgres, service_role) — both bypass RLS.
-- ───────────────────────────────────────────────────────────────────────────────

GRANT ALL ON public.org_memberships TO service_role;

ALTER TABLE public.org_memberships ENABLE ROW LEVEL SECURITY;

-- Verify: service_role can write; anon/authenticated are denied by RLS (no policy).
SELECT
  has_table_privilege('service_role','public.org_memberships','INSERT') AS svc_insert,
  relrowsecurity AS rls_enabled
FROM pg_class WHERE oid = 'public.org_memberships'::regclass;
