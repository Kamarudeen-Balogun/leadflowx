-- ───────────────────────────────────────────────────────────────────────────────
-- LeadFlowX — Enable RLS on all public tables (defense in depth)
-- ───────────────────────────────────────────────────────────────────────────────
-- WHY: This app never accesses public tables via the `anon` (public browser) or
-- `authenticated` keys — all data access is server-side, either through Prisma
-- (connects as `postgres`) or the Supabase service-role key (connects as
-- `service_role`). Both `postgres` and `service_role` have rolbypassrls=true, so
-- they are UNAFFECTED by RLS.
--
-- The risk this closes: migrations 054–056 granted broad table access to `anon`
-- and `authenticated`. With RLS OFF, if those grants ever get re-applied (e.g. a
-- migration re-run), the public browser key could read/write app data directly
-- via PostgREST. Enabling RLS with NO anon/authenticated policies means the
-- public key is denied even if it somehow regains table grants — two independent
-- layers instead of one.
--
-- We intentionally create NO policies for anon/authenticated: they get no access,
-- which is correct for this architecture. If the app ever adds direct client-side
-- table access, add scoped policies at that point (do NOT disable RLS).
--
-- The one former client-side read (settings/subscription page) was moved to the
-- server route /api/subscription in the same change set.
--
-- NOTE: this was applied to prod via dynamic SQL over all public tables; the
-- statements below are the explicit, reproducible equivalent for `db reset`.
-- ───────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.ad_credits               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_actions            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_configs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_consumption       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credits                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_statuses        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duplicate_leads          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_accounts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_replies            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_sequences          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_activities          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_forms               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tag_relations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tags                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_email_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.process_queue            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sent_emails              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sequence_emails          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unsubscribes             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_codes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_execution_logs  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_executions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_step_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_steps           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflows                ENABLE ROW LEVEL SECURITY;

-- ── Verify: anon/authenticated must NOT bypass; service_role/postgres must ──────
SELECT rolname, rolbypassrls FROM pg_roles
WHERE rolname IN ('service_role','postgres','anon','authenticated') ORDER BY rolname;
