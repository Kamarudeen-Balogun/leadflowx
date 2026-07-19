-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Authoritative Cron Jobs (supersedes 050 & 051)
-- ───────────────────────────────────────────────────────────────────────────────
-- This is the SINGLE source of truth for all scheduled jobs. Migrations 050 and
-- 051 are superseded — do NOT run them; they defined conflicting versions of the
-- same job names and one of them used an auth header the API rejects.
--
-- ARCHITECTURE (decided): pg_cron -> net.http_post -> Next.js /api/cron/* routes
-- DIRECTLY. No Supabase Edge Function hop. Every route authenticates with
--   Authorization: Bearer <CRON_SECRET>
-- (see src/lib/cron-auth.ts). The Supabase service-role key is NOT used here.
--
-- PREREQUISITES
--   1. pg_net extension (for HTTP from Postgres).
--   2. Set the two settings in Step 2 to real values, then run this whole file
--      in the Supabase SQL editor. Re-running is safe (jobs are unscheduled
--      first).
--
-- WHY BOTH URL + SECRET AS SETTINGS: pg_cron job bodies are stored as text and
-- read current_setting() at run time, so the values must persist. On Supabase,
-- set them as database-level settings (Step 2) — a plain SET only lasts the
-- session and the cron worker won't see it.
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Extensions ──────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── Step 2: Configuration ─────────────────────────────────────────────────────--
-- Replace the placeholders, then run. ALTER DATABASE persists across sessions so
-- the cron background worker can read them. Reconnect once after running these
-- two lines so current_setting() picks them up in the same session (optional —
-- the scheduled jobs will read them fine regardless).
--
--   ALTER DATABASE postgres SET "app.settings.app_url"     = 'https://your-app.vercel.app';
--   ALTER DATABASE postgres SET "app.settings.cron_secret" = 'your-CRON_SECRET-from-env';
--
-- Uncomment and edit:
-- ALTER DATABASE postgres SET "app.settings.app_url"     = '<YOUR_APP_URL_HERE>';
-- ALTER DATABASE postgres SET "app.settings.cron_secret" = '<YOUR_CRON_SECRET_HERE>';

-- ── Step 3: Clear any prior jobs (idempotent re-install) ─────────────────────────
-- Unschedule everything this file (and the superseded 050/051) may have created.
DO $$
DECLARE
  job_name text;
BEGIN
  FOREACH job_name IN ARRAY ARRAY[
    'process-queue',
    'check-email-replies',
    'daily-segment-emails',
    'weekly-digest-emails',
    'dormant-user-emails',
    'trial-expiring-alerts',
    'churn-prevention-emails'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = job_name) THEN
      PERFORM cron.unschedule(job_name);
    END IF;
  END LOOP;
END $$;

-- ── Step 4: Helper — build the Authorization header from settings ────────────────
-- (Inlined per-job below; kept as a comment for reference.)
--   'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)

-- ═══════════════════════════════════════════════════════════════════════════════
-- OPERATIONAL JOBS (the ones that were previously NOT scheduled at all)
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── Process enrichment queue — every 2 minutes ──────────────────────────────────
SELECT cron.schedule(
  'process-queue',
  '*/2 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/process-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := '{}'::jsonb
  );
  $$
);

-- ── Check email replies (IMAP/Gmail poll) — every 5 minutes ─────────────────────
SELECT cron.schedule(
  'check-email-replies',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/check-email-replies',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := '{}'::jsonb
  );
  $$
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- LIFECYCLE / MARKETING EMAIL JOBS
-- Cooldown + per-segment repeat guard + opt-out are enforced in the API
-- (src/lib/marketing-email.ts), so overlapping schedules can't double-send.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── Onboarding + trial-expiry nudges — daily at 09:00 UTC ───────────────────────
-- Runs the full segmenter; the API only emails segments that have a template and
-- pass the cooldown, so "daily" does not mean "email everyone daily".
SELECT cron.schedule(
  'daily-segment-emails',
  '0 9 * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('segment', 'all')
  );
  $$
);

-- ── Trial expiring soon — daily at 08:00 UTC ────────────────────────────────────
SELECT cron.schedule(
  'trial-expiring-alerts',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('segment', 'trial_expired')
  );
  $$
);

-- ── Dormant re-engagement — Wednesday 10:00 UTC ─────────────────────────────────
SELECT cron.schedule(
  'dormant-user-emails',
  '0 10 * * 3',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('segment', 'dormant')
  );
  $$
);

-- ── At-risk churn prevention — Friday 14:00 UTC ─────────────────────────────────
SELECT cron.schedule(
  'churn-prevention-emails',
  '0 14 * * 5',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/send-segment-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := jsonb_build_object('segment', 'at_risk_churn')
  );
  $$
);

-- ── Weekly digest — Monday 09:00 UTC ────────────────────────────────────────────
-- Real per-org lead-stats digest (distinct from the segment nudges above).
SELECT cron.schedule(
  'weekly-digest-emails',
  '0 9 * * 1',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.app_url', true) || '/api/cron/send-weekly-digest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.cron_secret', true)
    ),
    body := '{}'::jsonb
  );
  $$
);

-- ── Step 5: Verify ──────────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;

-- ───────────────────────────────────────────────────────────────────────────────
-- To remove ALL jobs later:
--   SELECT cron.unschedule(jobname) FROM cron.job;
-- ───────────────────────────────────────────────────────────────────────────────
