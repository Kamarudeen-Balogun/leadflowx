-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Schedule sequence processing via pg_cron (adds to 058)
-- ───────────────────────────────────────────────────────────────────────────────
-- Sequence advancement previously ran ONLY as an in-process setInterval loop
-- (src/lib/background-tasks.ts), which on Vercel serverless started per warm
-- lambda and exhausted the single pooled DB connection → "connection pool
-- timeout". That loop is now opt-in (RUN_IN_PROCESS_JOBS=true) and disabled on
-- Vercel. This migration moves the schedule to pg_cron, matching every other
-- operational job (058).
--
-- ARCHITECTURE / AUTH / CONFIG: identical to migration 058. GET handler, so
-- net.http_get with Authorization: Bearer <CRON_SECRET>. Before running,
-- replace the two placeholders everywhere:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
--
-- Re-running is safe: the job is unscheduled first.
-- ───────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-sequences') THEN
    PERFORM cron.unschedule('process-sequences');
  END IF;
END $$;

-- ── Advance active email sequences — every 2 minutes ────────────────────────────
SELECT cron.schedule(
  'process-sequences',
  '*/2 * * * *',
  $$
  SELECT net.http_get(
    url := '__APP_URL__/api/cron/process-sequences',
    headers := jsonb_build_object('Authorization', 'Bearer __CRON_SECRET__')
  );
  $$
);

-- ── Verify ──────────────────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;
