-- Complete reset of app_settings table with correct multi-tenant schema
-- This drops the table and recreates it with the proper composite unique constraint

-- Step 1: Drop the table completely
DROP TABLE IF EXISTS app_settings CASCADE;

-- Step 2: Recreate with correct schema
CREATE TABLE app_settings (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "organizationId" TEXT
);

-- Step 3: Add the correct composite unique constraint
CREATE UNIQUE INDEX app_settings_key_org_key ON app_settings(key, "organizationId");

-- Step 4: Add index on organizationId for faster queries
CREATE INDEX app_settings_organizationId_idx ON app_settings("organizationId");
