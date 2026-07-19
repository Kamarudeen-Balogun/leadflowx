-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Durable service_role grants (supersedes 054–057)
-- ───────────────────────────────────────────────────────────────────────────────
-- ROOT CAUSE this fixes: signup (/api/auth/signup) and onboarding
-- (/api/auth/onboard) use the Supabase service-role key, which authenticates as
-- the `service_role` DB role. Those routes INSERT into public.organizations,
-- public.users, and public.app_settings via PostgREST.
--
-- Migrations 054–057 granted `service_role` (and anon/authenticated) access with
-- `GRANT ALL ON ALL TABLES IN SCHEMA public`. That form only affects tables that
-- ALREADY EXIST when it runs. When the public tables were later dropped and
-- recreated, the new tables came back WITHOUT those grants — so service_role had
-- no INSERT on public.organizations and signup failed with
--   500 "Failed to create organization".
--
-- The durable fix is to ALSO set DEFAULT PRIVILEGES so every future table
-- automatically grants service_role. We set it both for the role that creates
-- the tables (postgres, used by Prisma) and for the current default set.
--
-- RLS note: RLS is currently DISABLED on public tables and service_role has
-- rolbypassrls anyway, so these grants are what gates access. If RLS is enabled
-- later, service_role still bypasses it; anon/authenticated would then need
-- policies. This migration does NOT grant anon/authenticated (see security note
-- at bottom) — only service_role, which is server-side only.

-- ── Current objects ──────────────────────────────────────────────────────────
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES    IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ── Future objects created by postgres (Prisma migrate / db push run as postgres)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES    TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;

-- ── Future objects created under the current default set ───────────────────────
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES    TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;

-- ── Verify ─────────────────────────────────────────────────────────────────────
SELECT
  has_table_privilege('service_role','public.organizations','INSERT') AS org_insert,
  has_table_privilege('service_role','public.users','INSERT')         AS user_insert,
  has_table_privilege('service_role','public.app_settings','INSERT')  AS settings_insert;

-- ───────────────────────────────────────────────────────────────────────────────
-- SECURITY NOTE: migrations 054–056 granted ALL on public tables to `anon` and
-- `authenticated` too. `anon` is the PUBLIC browser key — granting it table
-- access is only safe because RLS gates it, but RLS is currently OFF here. Those
-- broad anon/authenticated grants were NOT reproduced in this migration. Review
-- whether they should be revoked; with RLS off, direct PostgREST access under the
-- anon key could read/write app data. (Current check earlier showed anon has no
-- SELECT on these recreated tables, which is the safe state — keep it that way.)
-- ───────────────────────────────────────────────────────────────────────────────
