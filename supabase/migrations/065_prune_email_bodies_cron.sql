-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Email-body retention prune cron (adds to the authoritative set in 058)
-- ───────────────────────────────────────────────────────────────────────────────
-- Storage GC. Strips the heavy body text off email rows older than the retention
-- window (180 days, see RETENTION_DAYS in the route) so storage-per-org stops
-- growing without bound. It NEVER deletes rows — reply-matching anchors
-- (trackingId/messageId) and AI analysis (sentiment/summary) stay intact; only
-- the bulky text is dropped:
--     sent_emails.body        -> NULL
--     email_replies.body      -> ''    (column is NOT NULL)
--     sequence_emails.htmlBody -> NULL (plaintext `body` kept, so the thread
--                                       still renders — no display degradation)
--
-- ARCHITECTURE (identical to 058): pg_cron -> pg_net -> Next.js /api/cron/* route
-- DIRECTLY, authenticated with `Authorization: Bearer <CRON_SECRET>`
-- (see src/lib/cron-auth.ts). GET handler → net.http_get.
--
-- The route prunes in batches and is fully idempotent (guards skip already-empty
-- rows), so overlapping or repeated runs are safe and cheap. Weekly is plenty
-- for a 180-day window: each run only touches rows that aged past the cutoff in
-- the preceding week (the first run clears the whole existing backlog).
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
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'prune-email-bodies') THEN
    PERFORM cron.unschedule('prune-email-bodies');
  END IF;
END $$;

-- ── Prune email bodies — weekly, Sunday 04:23 UTC ───────────────────────────────
SELECT cron.schedule(
  'prune-email-bodies',
  '23 4 * * 0',
  $$
  SELECT net.http_get(
    url := '__APP_URL__/api/cron/prune-email-bodies',
    headers := jsonb_build_object('Authorization', 'Bearer __CRON_SECRET__')
  );
  $$
);

-- ── Verify ──────────────────────────────────────────────────────────────────────
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'prune-email-bodies';

-- ───────────────────────────────────────────────────────────────────────────────
-- To remove later:
--   SELECT cron.unschedule('prune-email-bodies');
-- ───────────────────────────────────────────────────────────────────────────────
