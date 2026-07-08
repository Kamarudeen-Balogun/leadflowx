-- Remove calendar and scheduling tables
-- These features have been removed from the application

DROP TABLE IF EXISTS "calendar_events" CASCADE;
DROP TABLE IF EXISTS "calendars" CASCADE;
DROP TABLE IF EXISTS "scheduling_links" CASCADE;
DROP TABLE IF EXISTS "scheduling_settings" CASCADE;
DROP TABLE IF EXISTS "sub_accounts" CASCADE;