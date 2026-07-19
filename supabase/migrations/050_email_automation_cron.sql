-- ⚠️ SUPERSEDED BY 058_cron_jobs_authoritative.sql — DO NOT RUN.
-- Kept for history only. This file conflicts with 051 (same job names, different
-- URLs) and does not schedule the operational process-queue / check-email-replies
-- jobs. Use 058 instead.
--
-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX Email Automation Cron Jobs
-- ───────────────────────────────────────────────────────────────────────────────
-- This migration sets up automated email notifications using pg_cron
-- 
-- PREREQUISITES:
-- 1. Enable pg_cron extension (already enabled in Supabase by default)
-- 2. Enable pg_net extension for HTTP requests
-- 3. Set your APP_URL and CRON_SECRET in the script below
-- 
-- HOW IT WORKS:
-- - Cron jobs run on a schedule (daily, weekly, etc.)
-- - They call your Next.js API endpoint via HTTP
-- - The API endpoint processes users and sends emails via Resend
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Enable required extensions ─────────────────────────────────────────

-- pg_cron is usually already enabled in Supabase
-- Uncomment if needed:
-- CREATE EXTENSION IF NOT EXISTS pg_cron;

-- pg_net is required for making HTTP requests from Postgres
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── Step 2: Configuration ──────────────────────────────────────────────────────

-- IMPORTANT: Replace these with your actual values!
-- Your app URL (Vercel deployment or ngrok for development)
-- Your CRON_SECRET from .env file (for authentication)

-- Set your app URL (replace with your actual Vercel URL)
SET "app.settings.app_url" = '<YOUR_APP_URL_HERE>';

-- Set your CRON_SECRET (replace with your actual CRON_SECRET from .env)
SET "app.settings.cron_secret" = '<YOUR_CRON_SECRET_HERE>';

-- ── Step 3: Create Cron Jobs ──────────────────────────────────────────────────

-- ── Daily Segment Email Job (Runs at 9 AM UTC daily) ───────────────────────────
-- Sends personalized emails to users based on their segment
SELECT cron.schedule(
  'daily-segment-emails',
  '0 9 * * *',  -- Every day at 9:00 AM UTC
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('all', true)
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
      url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('all', true)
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
      url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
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
      url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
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
      url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
      ),
      body := jsonb_build_object('segment', 'at_risk_churn')
    );
  $$
);

-- ── Step 4: Verify Cron Jobs ─────────────────────────────────────────────────

-- View all scheduled jobs
SELECT jobid, schedule, command, nodename, nodeport, database, username, active 
FROM cron.job 
ORDER BY jobid;

-- ── Step 5: (Optional) Unschedule jobs ────────────────────────────────────────
-- Uncomment to remove jobs:
-- SELECT cron.unschedule('daily-segment-emails');
-- SELECT cron.unschedule('weekly-digest-emails');
-- SELECT cron.unschedule('dormant-user-emails');
-- SELECT cron.unschedule('trial-expiring-alerts');
-- SELECT cron.unschedule('churn-prevention-emails');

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