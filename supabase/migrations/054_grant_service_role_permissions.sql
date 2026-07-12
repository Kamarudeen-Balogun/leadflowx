-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX Grant Service Role Permissions
-- ───────────────────────────────────────────────────────────────────────────────
-- This migration grants the service role full access to all tables in the public schema
-- In Supabase, the service role connects as 'postgres' user with the service_role key

-- Grant ALL permissions on all tables to authenticated and anon roles (for RLS bypass)
-- The service role uses the 'authenticator' role which transitions to 'anon' or 'authenticated'
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon;

-- Grant to postgres role (this is what the service role actually uses)
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres;

-- Grant USAGE on schema public
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO anon;

-- Ensure roles can create objects in public schema
GRANT CREATE ON SCHEMA public TO authenticated;
GRANT CREATE ON SCHEMA public TO anon;

-- ───────────────────────────────────────────────────────────────────────────────