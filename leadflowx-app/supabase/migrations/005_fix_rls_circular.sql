-- Fix circular RLS dependency on users table
-- Users must be able to read their own record to resolve get_org_id()

-- Drop existing users policies
DROP POLICY IF EXISTS "users_select" ON "users";
DROP POLICY IF EXISTS "users_insert" ON "users";
DROP POLICY IF EXISTS "users_update" ON "users";
DROP POLICY IF EXISTS "users_delete" ON "users";

-- Users can read their own record (needed for get_org_id() to work)
CREATE POLICY "users_select" ON "users"
  FOR SELECT USING (
    id = auth.uid()::TEXT
    OR "organizationId" = public.get_org_id()
  );

CREATE POLICY "users_insert" ON "users"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "users_update" ON "users"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "users_delete" ON "users"
  FOR DELETE USING ("organizationId" = public.get_org_id());
