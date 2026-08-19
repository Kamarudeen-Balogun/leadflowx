-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Apply Plan Changes Cron Job (SEC-006)
-- ───────────────────────────────────────────────────────────────────────────────
-- Adds a pg_cron job that calls /api/cron/apply-plan-changes every hour. The route
-- flips scheduled "let my current plan finish first" switches: for each org whose
-- subscription window has closed (pendingPlan set AND subscriptionEndsAt <= now),
-- it sets plan = pendingPlan, recomputes limits, stamps a fresh window, and clears
-- pendingPlan. Orgs with no pending switch are untouched. Charges nothing.
--
-- Before running, replace the two placeholders:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
-- ───────────────────────────────────────────────────────────────────────────────

-- ── Step 1: Unschedule if already exists (idempotent) ────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'apply-plan-changes') THEN
    PERFORM cron.unschedule('apply-plan-changes');
  END IF;
END $$;

-- ── Step 2: Schedule ─────────────────────────────────────────────────────────
-- Hourly at :17 (off-minute to avoid colliding with other jobs on :00).
SELECT cron.schedule(
  'apply-plan-changes',
  '17 * * * *',
  $$
  SELECT net.http_post(
    url := '__APP_URL__/api/cron/apply-plan-changes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer __CRON_SECRET__'),
    body := '{}'::jsonb
  );
  $$
);

-- ── Step 3: Verify ───────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'apply-plan-changes';
