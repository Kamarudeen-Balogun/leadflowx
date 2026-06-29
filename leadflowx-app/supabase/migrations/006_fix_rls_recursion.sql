-- Fix RLS recursion on users table
-- The get_org_id() function queries users table, causing infinite recursion

-- Drop existing users policies
DROP POLICY IF EXISTS "users_select" ON "users";
DROP POLICY IF EXISTS "users_insert" ON "users";
DROP POLICY IF EXISTS "users_update" ON "users";
DROP POLICY IF EXISTS "users_delete" ON "users";

-- Users can read their own record only
CREATE POLICY "users_select" ON "users"
  FOR SELECT USING (id = auth.uid()::TEXT);

CREATE POLICY "users_insert" ON "users"
  FOR INSERT WITH CHECK (true);

CREATE POLICY "users_update" ON "users"
  FOR UPDATE USING (id = auth.uid()::TEXT);

CREATE POLICY "users_delete" ON "users"
  FOR DELETE USING (id = auth.uid()::TEXT);

-- Fix get_org_id to use security definer (bypasses RLS)
CREATE OR REPLACE FUNCTION public.get_org_id()
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT "organizationId" FROM "users" WHERE id = auth.uid()::TEXT;
$$;
