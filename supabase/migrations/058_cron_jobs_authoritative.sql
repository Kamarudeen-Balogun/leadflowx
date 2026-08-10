-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Authoritative Cron Jobs (supersedes 050 & 051)
-- ───────────────────────────────────────────────────────────────────────────────
-- SINGLE source of truth for all scheduled jobs. Migrations 050 and 051 are
-- superseded — do NOT run them; they defined conflicting versions of the same
-- job names and used an auth path the API rejects.
--
-- ARCHITECTURE: pg_cron -> pg_net -> Next.js /api/cron/* routes DIRECTLY. No
-- Supabase Edge Function hop. Every route authenticates with
--   Authorization: Bearer <CRON_SECRET>
-- (see src/lib/cron-auth.ts). The Supabase service-role key is NOT used here.
--
-- METHOD MATTERS: process-queue and check-email-replies are GET handlers, so
-- they use net.http_get. The email jobs are POST handlers, so they use
-- net.http_post with a JSON body.
--
-- CONFIG: On Supabase the app DB role cannot run `ALTER DATABASE ... SET`
-- (permission denied — needs superuser), so we do NOT use current_setting().
-- Instead, the app URL and CRON_SECRET are inlined directly into each job body.
-- Job bodies live in the cron.job table, which is only readable by privileged
-- roles, so the secret is not world-readable. Before running this file, replace
-- the two placeholders everywhere:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
-- (In an editor: find-and-replace __APP_URL__ and __CRON_SECRET__.)
--
-- Re-running is safe: Step 3 unschedules the jobs first.
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Extensions ──────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── Step 2: Clear any prior jobs (idempotent re-install) ─────────────────────────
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

-- ═══════════════════════════════════════════════════════════════════════════════
-- OPERATIONAL JOBS (GET handlers — use net.http_get)
-- These are the time-sensitive jobs that were previously NOT scheduled at all.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ── Process enrichment queue — every 5 minutes ──────────────────────────────────
-- Schedule reduced from */2 to */5 (2026-08) to cut Vercel Fluid Active-CPU: the
-- queue is idle most ticks, so 5-minute cadence is ample and ~60% cheaper.
SELECT cron.schedule(
  'process-queue',
  '*/5 * * * *',
  $$
  SELECT net.http_get(
    url := '__APP_URL__/api/cron/process-queue',
    headers := jsonb_build_object('Authorization', 'Bearer __CRON_SECRET__')
  );
  $$
);

-- ── Check email replies (IMAP/Gmail poll) — every 15 minutes ────────────────────
-- Schedule reduced from */5 to */15 (2026-08) to cut Vercel Fluid Active-CPU.
SELECT cron.schedule(
  'check-email-replies',
  '*/15 * * * *',
  $$
  SELECT net.http_get(
    url := '__APP_URL__/api/cron/check-email-replies',
    headers := jsonb_build_object('Authorization', 'Bearer __CRON_SECRET__')
  );
  $$
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- LIFECYCLE / MARKETING EMAIL JOBS (POST handlers — use net.http_post)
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
    url := '__APP_URL__/api/cron/send-segment-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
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
    url := '__APP_URL__/api/cron/send-segment-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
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
    url := '__APP_URL__/api/cron/send-segment-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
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
    url := '__APP_URL__/api/cron/send-segment-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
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
    url := '__APP_URL__/api/cron/send-weekly-digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
    body := '{}'::jsonb
  );
  $$
);

-- ── Step 4: Verify ──────────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;

-- Recent outcomes (status should be 'succeeded'; check net._http_response for the
-- HTTP status code returned by the app):
--   SELECT j.jobname, d.status, d.return_message, d.start_time
--   FROM cron.job_run_details d JOIN cron.job j ON j.jobid = d.jobid
--   ORDER BY d.start_time DESC LIMIT 10;
--   SELECT id, status_code, LEFT(content,200), created
--   FROM net._http_response ORDER BY created DESC LIMIT 10;

-- ───────────────────────────────────────────────────────────────────────────────
-- To remove ALL jobs later:
--   SELECT cron.unschedule(jobname) FROM cron.job;
-- ───────────────────────────────────────────────────────────────────────────────
