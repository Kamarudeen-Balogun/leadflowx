-- WARNING: This migration was designed for local development only
-- It has been disabled to prevent data loss on production databases
-- If you need to clear data, use: npx supabase db reset

DO $$
BEGIN
    RAISE WARNING 'Migration 004_clear_data.sql is disabled to prevent data loss. If you need to clear data, use: npx supabase db reset';
END $$;
