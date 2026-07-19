# Cron Jobs

Authoritative reference for LeadFlowX scheduled jobs.

## Architecture

Scheduling is done by **Supabase `pg_cron`**, which calls the Next.js
`/api/cron/*` routes **directly** over HTTP via `pg_net`. There is no Supabase
Edge Function in the path (the functions under `supabase/functions/` are
deprecated — see the banners in those files).

```
pg_cron  ──net.http_post──▶  https://<app>/api/cron/<job>
             Authorization: Bearer <CRON_SECRET>
```

Vercel Cron is intentionally **not** used: on the free Hobby plan it is capped
at daily frequency and 2 jobs, which cannot run the 2-minute queue or 5-minute
reply poll. `vercel.json` has an empty `crons` array.

## Authentication

Every `/api/cron/*` route calls `assertCronAuth()` ([src/lib/cron-auth.ts](../src/lib/cron-auth.ts)):

- Requires `Authorization: Bearer <CRON_SECRET>`.
- **Fails closed**: if `CRON_SECRET` is unset the route returns 401.

`CRON_SECRET` must be identical in the app environment and in the Supabase
database setting (`app.settings.cron_secret`).

## The jobs

| Job | Route | Schedule (UTC) | Purpose |
|-----|-------|----------------|---------|
| `process-queue` | `/api/cron/process-queue` | every 2 min | Lead enrichment queue |
| `check-email-replies` | `/api/cron/check-email-replies` | every 5 min | IMAP/Gmail reply detection |
| `daily-segment-emails` | `/api/cron/send-segment-emails` | daily 09:00 | Lifecycle nudges (segment=all) |
| `trial-expiring-alerts` | `/api/cron/send-segment-emails` | daily 08:00 | Trial-expiry nudges |
| `dormant-user-emails` | `/api/cron/send-segment-emails` | Wed 10:00 | Dormant re-engagement |
| `churn-prevention-emails` | `/api/cron/send-segment-emails` | daily | At-risk churn saves |
| `weekly-digest-emails` | `/api/cron/send-weekly-digest` | Mon 09:00 | Per-org pipeline digest |

`process-queue` and `check-email-replies` are the time-sensitive operational
jobs. Before migration 058 they were **not scheduled at all** — confirm they
appear in `cron.job` after install.

## Marketing email safety

Segment and digest emails are marketing/lifecycle email and are rate-limited in
[src/lib/marketing-email.ts](../src/lib/marketing-email.ts):

- **Opt-out**: users with `marketingOptOut = true` are never emailed.
- **Global cooldown**: at most one marketing email per user per
  `MARKETING_COOLDOWN_DAYS` (7).
- **Per-segment repeat guard**: the same segment is not repeated within
  `SEGMENT_REPEAT_DAYS` (30).
- **No default send**: `getSegmentEmail()` returns `null` for
  `active_free_user` and unmapped segments, so a daily run does not email every
  engaged user.
- **Unsubscribe**: every marketing email carries RFC 8058 `List-Unsubscribe`
  headers and links to `/api/unsubscribe/marketing?token=...`.

These guards are enforced in the API, so overlapping schedules cannot
double-send. Transactional email (verification, password reset, welcome) never
goes through this path and is never gated.

## Installing / updating the schedule

1. Open the Supabase SQL editor for the project.
2. Open [supabase/migrations/058_cron_jobs_authoritative.sql](../supabase/migrations/058_cron_jobs_authoritative.sql).
3. In **Step 2**, set the two database settings to real values:
   ```sql
   ALTER DATABASE postgres SET "app.settings.app_url"     = 'https://your-app.vercel.app';
   ALTER DATABASE postgres SET "app.settings.cron_secret" = 'your-CRON_SECRET';
   ```
4. Run the whole file. Re-running is safe — it unschedules the jobs first.
5. Verify:
   ```sql
   SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;
   ```

Migrations `050` and `051` are **superseded** and must not be run (they defined
conflicting job definitions and a broken auth path).

## Manual testing

```bash
# Should 401 without the secret:
curl -i https://<app>/api/cron/process-queue

# Should run:
curl -i -H "Authorization: Bearer $CRON_SECRET" https://<app>/api/cron/process-queue

# Preview segment sends without emailing (dry run):
curl -i -X POST https://<app>/api/cron/send-segment-emails \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"segment":"all","dryRun":true}'
```
