-- ⚠️ SUPERSEDED BY 058_cron_jobs_authoritative.sql — DO NOT RUN.
-- Kept for history only. The Edge Function path this file uses forwards the
-- Supabase service-role key as the Bearer token, but the Next.js routes require
-- Bearer <CRON_SECRET>, so these calls return 401. Use 058 (direct route calls)
-- instead.
--
-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX Cron Jobs Setup
-- ───────────────────────────────────────────────────────────────────────────────
-- This script sets up automated email notifications using Supabase Cron
-- 
-- PREREQUISITES:
-- 1. Enable pg_net extension for HTTP requests
-- 2. Set your CRON_SECRET in the script below
-- 
-- HOW IT WORKS:
-- - Cron jobs run on a schedule (daily, weekly, etc.)
-- - They call your Supabase Edge Function via HTTP
-- - The Edge Function calls your Next.js API endpoint
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Enable required extensions ─────────────────────────────────────────

-- pg_net is required for making HTTP requests from Postgres
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── Step 2: Configuration ──────────────────────────────────────────────────────

-- IMPORTANT: Replace these with your actual values!
-- Your CRON_SECRET from .env file (for authentication)
-- Your Supabase project URL
-- Your Supabase Service Role Key (for API calls)

-- Set your CRON_SECRET (change this to match your .env CRON_SECRET)
SET "app.settings.cron_secret" = '<YOUR_CRON_SECRET_HERE>';

-- Set your Supabase project URL
SET "app.settings.supabase_url" = '<YOUR_SUPABASE_URL_HERE>';

-- Set your Supabase Service Role Key (for API calls)
-- This is used to authenticate the Edge Function calls
SET "app.settings.supabase_service_role_key" = '<YOUR_SUPABASE_SERVICE_ROLE_KEY_HERE>';

-- ── Step 3: Create Cron Jobs ──────────────────────────────────────────────────

-- ── Daily Segment Email Job (Runs at 9 AM UTC daily) ───────────────────────────
-- Sends personalized emails to users based on their segment
SELECT cron.schedule(
  'daily-segment-emails',
  '0 9 * * *',  -- Every day at 9:00 AM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true),
        'X-Cron-Secret', current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'all')
    );
  $$
);

-- ── Weekly Digest Job (Runs Monday at 9 AM UTC) ───────────────────────────────
-- Sends weekly summary emails with lead statistics
SELECT cron.schedule(
  'weekly-digest-emails',
  '0 9 * * 1',  -- Every Monday at 9:00 AM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true),
        'X-Cron-Secret', current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'all')
    );
  $$
);

-- ── Dormant User Re-engagement (Runs Wednesday at 10 AM UTC) ──────────────────
-- Sends re-engagement emails to users who haven't been active
SELECT cron.schedule(
  'dormant-user-emails',
  '0 10 * * 3',  -- Every Wednesday at 10:00 AM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true),
        'X-Cron-Secret', current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'dormant')
    );
  $$
);

-- ── Trial Expiring Soon Alert (Runs daily at 8 AM UTC) ───────────────────────
-- Sends alerts to users whose trial is about to expire
SELECT cron.schedule(
  'trial-expiring-alerts',
  '0 8 * * *',  -- Every day at 8:00 AM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true),
        'X-Cron-Secret', current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'trial_expired')
    );
  $$
);

-- ── At Risk Churn Prevention (Runs Friday at 2 PM UTC) ────────────────────────
-- Sends retention emails to users showing declining engagement
SELECT cron.schedule(
  'churn-prevention-emails',
  '0 14 * * 5',  -- Every Friday at 2:00 PM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key', true),
        'X-Cron-Secret', current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'at_risk_churn')
    );
  $$
);

-- ── Step 4: Verify Cron Jobs ─────────────────────────────────────────────────

-- View all scheduled jobs
SELECT jobid, schedule, nodename, nodeport, database, username, active 
FROM cron.job 
ORDER BY jobid;

-- ───────────────────────────────────────────────────────────────────────────────
-- CRON SCHEDULE REFERENCE:
-- ───────────────────────────────────────────────────────────────────────────────
-- Format: 'minute hour day month weekday'
-- 
-- Examples:
-- '0 9 * * *'     - Every day at 9:00 AM UTC
-- '0 9 * * 1'     - Every Monday at 9:00 AM UTC
-- '0 10 * * 3'    - Every Wednesday at 10:00 AM UTC
-- '0 14 * * 5'    - Every Friday at 2:00 PM UTC
-- '0 */6 * * *'   - Every 6 hours
-- '30 8 * * 1-5'  - Weekdays at 8:30 AM UTC
-- ───────────────────────────────────────────────────────────────────────────────