-- Enable RLS and add policies for multi-tenant isolation
-- All tables are scoped to organization_id via the users table

-- Enable RLS on all tables
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_actions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "duplicate_leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sequence_emails" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_replies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "unsubscribes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "process_queue" ENABLE ROW LEVEL SECURITY;

-- Helper function to get user's organization_id
CREATE OR REPLACE FUNCTION public.get_org_id()
RETURNS TEXT AS $$
  SELECT "organizationId" FROM "users" WHERE id = auth.uid()::TEXT;
$$ LANGUAGE SQL STABLE;

-- ── Organizations ───────────────────────────────────────────────────────────
-- Users can only see their own organization
CREATE POLICY "org_select" ON "organizations"
  FOR SELECT USING (id = public.get_org_id());

CREATE POLICY "org_update" ON "organizations"
  FOR UPDATE USING (id = public.get_org_id());

-- ── Users ────────────────────────────────────────────────────────────────────
-- Users can see all users in their organization
CREATE POLICY "users_select" ON "users"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "users_insert" ON "users"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "users_update" ON "users"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "users_delete" ON "users"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Leads ────────────────────────────────────────────────────────────────────
CREATE POLICY "leads_select" ON "leads"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "leads_insert" ON "leads"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "leads_update" ON "leads"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "leads_delete" ON "leads"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Campaigns ────────────────────────────────────────────────────────────────
CREATE POLICY "campaigns_select" ON "campaigns"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "campaigns_insert" ON "campaigns"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "campaigns_update" ON "campaigns"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "campaigns_delete" ON "campaigns"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Events ───────────────────────────────────────────────────────────────────
-- Events are accessed via leads, so we check lead's organization
CREATE POLICY "events_select" ON "events"
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "events"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "events_insert" ON "events"
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "events"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "events_delete" ON "events"
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "events"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

-- ── Agent Actions ────────────────────────────────────────────────────────────
CREATE POLICY "agent_actions_select" ON "agent_actions"
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "agent_actions"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "agent_actions_insert" ON "agent_actions"
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "agent_actions"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "agent_actions_update" ON "agent_actions"
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "agent_actions"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "agent_actions_delete" ON "agent_actions"
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "agent_actions"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

-- ── Duplicate Leads ──────────────────────────────────────────────────────────
CREATE POLICY "duplicate_leads_select" ON "duplicate_leads"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "duplicate_leads_insert" ON "duplicate_leads"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "duplicate_leads_delete" ON "duplicate_leads"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Agent Configs ────────────────────────────────────────────────────────────
CREATE POLICY "agent_configs_select" ON "agent_configs"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "agent_configs_insert" ON "agent_configs"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "agent_configs_update" ON "agent_configs"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

-- ─ Email Sequences ──────────────────────────────────────────────────────────
CREATE POLICY "email_sequences_select" ON "email_sequences"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "email_sequences_insert" ON "email_sequences"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "email_sequences_update" ON "email_sequences"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "email_sequences_delete" ON "email_sequences"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ─ Sequence Emails ──────────────────────────────────────────────────────────
CREATE POLICY "sequence_emails_select" ON "sequence_emails"
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM "email_sequences" WHERE "email_sequences".id = "sequence_emails"."sequenceId" AND "email_sequences"."organizationId" = public.get_org_id())
  );

CREATE POLICY "sequence_emails_insert" ON "sequence_emails"
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM "email_sequences" WHERE "email_sequences".id = "sequence_emails"."sequenceId" AND "email_sequences"."organizationId" = public.get_org_id())
  );

CREATE POLICY "sequence_emails_update" ON "sequence_emails"
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM "email_sequences" WHERE "email_sequences".id = "sequence_emails"."sequenceId" AND "email_sequences"."organizationId" = public.get_org_id())
  );

CREATE POLICY "sequence_emails_delete" ON "sequence_emails"
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM "email_sequences" WHERE "email_sequences".id = "sequence_emails"."sequenceId" AND "email_sequences"."organizationId" = public.get_org_id())
  );

-- ── Email Replies ───────────────────────────────────────────────────────────
CREATE POLICY "email_replies_select" ON "email_replies"
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "email_replies"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "email_replies_insert" ON "email_replies"
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "email_replies"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "email_replies_update" ON "email_replies"
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "email_replies"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "email_replies_delete" ON "email_replies"
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "email_replies"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

-- ── Email Accounts ───────────────────────────────────────────────────────────
CREATE POLICY "email_accounts_select" ON "email_accounts"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "email_accounts_insert" ON "email_accounts"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "email_accounts_update" ON "email_accounts"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "email_accounts_delete" ON "email_accounts"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Unsubscribes ─────────────────────────────────────────────────────────────
CREATE POLICY "unsubscribes_select" ON "unsubscribes"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "unsubscribes_insert" ON "unsubscribes"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "unsubscribes_delete" ON "unsubscribes"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── App Settings ─────────────────────────────────────────────────────────────
CREATE POLICY "app_settings_select" ON "app_settings"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "app_settings_insert" ON "app_settings"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "app_settings_update" ON "app_settings"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

-- ── Notifications ────────────────────────────────────────────────────────────
CREATE POLICY "notifications_select" ON "notifications"
  FOR SELECT USING ("organizationId" = public.get_org_id());

CREATE POLICY "notifications_insert" ON "notifications"
  FOR INSERT WITH CHECK ("organizationId" = public.get_org_id());

CREATE POLICY "notifications_update" ON "notifications"
  FOR UPDATE USING ("organizationId" = public.get_org_id());

CREATE POLICY "notifications_delete" ON "notifications"
  FOR DELETE USING ("organizationId" = public.get_org_id());

-- ── Process Queue ────────────────────────────────────────────────────────────
CREATE POLICY "process_queue_select" ON "process_queue"
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "process_queue"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "process_queue_insert" ON "process_queue"
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "process_queue"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "process_queue_update" ON "process_queue"
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "process_queue"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );

CREATE POLICY "process_queue_delete" ON "process_queue"
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM "leads" WHERE "leads".id = "process_queue"."leadId" AND "leads"."organizationId" = public.get_org_id())
  );
