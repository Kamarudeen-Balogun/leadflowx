-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Process Workflows Cron Job
-- ───────────────────────────────────────────────────────────────────────────────
-- Adds a pg_cron job that calls /api/cron/process-workflows every 10 minutes.
-- This job: (1) resumes paused workflow executions whose wait period has elapsed,
--           (2) fires time_based workflow triggers.
--
-- Before running, replace the two placeholders:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Unschedule if already exists (idempotent) ────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-workflows') THEN
    PERFORM cron.unschedule('process-workflows');
  END IF;
END $$;

-- ── Step 2: Schedule ─────────────────────────────────────────────────────────
-- Schedule relaxed from */5 to */10 (2026-08) to cut Vercel Fluid Active-CPU.
SELECT cron.schedule(
  'process-workflows',
  '*/10 * * * *',
  $$
  SELECT net.http_post(
    url := '__APP_URL__/api/cron/process-workflows',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
    body := '{}'::jsonb
  );
  $$
);

-- ── Step 3: Verify ───────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'process-workflows';
