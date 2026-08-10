-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Meeting reminders cron (adds to the authoritative set in 058)
-- ───────────────────────────────────────────────────────────────────────────────
-- Sends a ~30-minute pre-meeting reminder to the invitee AND the host, through
-- the org's own connected email account (NOT the platform Resend account).
--
-- ARCHITECTURE (identical to 058): pg_cron -> pg_net -> Next.js /api/cron/* route
-- DIRECTLY, authenticated with `Authorization: Bearer <CRON_SECRET>`
-- (see src/lib/cron-auth.ts). GET handler → net.http_get.
--
-- The route self-guards idempotency (meetings.reminderSentAt), so overlapping
-- runs can't double-send. Every 10 minutes gives 20–30 min of notice on the
-- 30-minute lead time (REMINDER_LEAD_MS), which is fine for a reminder — and is
-- half the invocations of the old */5 (2026-08 Vercel Fluid Active-CPU cut).
--
-- Before running, replace the two placeholders everywhere:
--     __APP_URL__       e.g. https://leadflowx-neon.vercel.app   (no trailing /)
--     __CRON_SECRET__   the exact CRON_SECRET from the app environment
--
-- Re-running is safe: it unschedules the job first.
-- ───────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS pg_net;

-- Idempotent re-install.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'send-meeting-reminders') THEN
    PERFORM cron.unschedule('send-meeting-reminders');
  END IF;
END $$;

-- ── Meeting reminders — every 10 minutes ────────────────────────────────────────
SELECT cron.schedule(
  'send-meeting-reminders',
  '*/10 * * * *',
  $$
  SELECT net.http_get(
    url := '__APP_URL__/api/cron/send-meeting-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer __CRON_SECRET__')
  );
  $$
);

-- ── Verify ──────────────────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'send-meeting-reminders';

-- ───────────────────────────────────────────────────────────────────────────────
-- To remove later:
--   SELECT cron.unschedule('send-meeting-reminders');
-- ───────────────────────────────────────────────────────────────────────────────
