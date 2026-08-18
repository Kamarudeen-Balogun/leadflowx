-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Twitter Monitor Cron Job
-- ───────────────────────────────────────────────────────────────────────────────
-- Adds a pg_cron job that calls /api/cron/twitter-monitor every 15 minutes.
-- The route sweeps every org with an active Twitter account and, for those that
-- have enabled monitoring (Workflows → Twitter Automation), imports new leads
-- from their configured search queries and @-mentions. Disabled orgs are a no-op.
--
-- Before running, replace the two placeholders:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Unschedule if already exists (idempotent) ────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'twitter-monitor') THEN
    PERFORM cron.unschedule('twitter-monitor');
  END IF;
END $$;

-- ── Step 2: Schedule ─────────────────────────────────────────────────────────
-- Every 15 minutes (offset to :07 to avoid colliding with other jobs on :00).
SELECT cron.schedule(
  'twitter-monitor',
  '7,22,37,52 * * * *',
  $$
  SELECT net.http_post(
    url := '__APP_URL__/api/cron/twitter-monitor',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
    body := '{}'::jsonb
  );
  $$
);

-- ── Step 3: Verify ───────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'twitter-monitor';
