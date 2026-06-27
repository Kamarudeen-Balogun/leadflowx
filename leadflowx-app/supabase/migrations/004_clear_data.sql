-- Clear all existing data for fresh start
-- Run this AFTER RLS is enabled (requires service_role key to bypass RLS)

TRUNCATE TABLE "process_queue" CASCADE;
TRUNCATE TABLE "notifications" CASCADE;
TRUNCATE TABLE "app_settings" CASCADE;
TRUNCATE TABLE "unsubscribes" CASCADE;
TRUNCATE TABLE "email_accounts" CASCADE;
TRUNCATE TABLE "email_replies" CASCADE;
TRUNCATE TABLE "sequence_emails" CASCADE;
TRUNCATE TABLE "email_sequences" CASCADE;
TRUNCATE TABLE "agent_configs" CASCADE;
TRUNCATE TABLE "duplicate_leads" CASCADE;
TRUNCATE TABLE "agent_actions" CASCADE;
TRUNCATE TABLE "events" CASCADE;
TRUNCATE TABLE "leads" CASCADE;
TRUNCATE TABLE "campaigns" CASCADE;
TRUNCATE TABLE "users" CASCADE;
TRUNCATE TABLE "organizations" CASCADE;
