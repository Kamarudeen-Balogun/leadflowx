-- Performance indexes for LeadFlowX
-- Run this migration to add indexes for better query performance

-- ============================================
-- Users table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_org_id_idx" ON "users"("orgId");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");
CREATE INDEX IF NOT EXISTS "users_org_role_idx" ON "users"("orgId", "role");

-- ============================================
-- Leads table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "leads_org_id_idx" ON "leads"("orgId");
CREATE INDEX IF NOT EXISTS "leads_status_idx" ON "leads"("status");
CREATE INDEX IF NOT EXISTS "leads_created_at_idx" ON "leads"("createdAt");
CREATE INDEX IF NOT EXISTS "leads_email_idx" ON "leads"("email");
CREATE INDEX IF NOT EXISTS "leads_org_status_idx" ON "leads"("orgId", "status");
CREATE INDEX IF NOT EXISTS "leads_org_created_idx" ON "leads"("orgId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "leads_assigned_to_idx" ON "leads"("assignedTo");

-- ============================================
-- Workflows table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "workflows_org_id_idx" ON "workflows"("orgId");
CREATE INDEX IF NOT EXISTS "workflows_active_idx" ON "workflows"("isActive");
CREATE INDEX IF NOT EXISTS "workflows_org_active_idx" ON "workflows"("orgId", "isActive");

-- ============================================
-- Email Templates table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "email_templates_org_id_idx" ON "email_templates"("orgId");
CREATE INDEX IF NOT EXISTS "email_templates_org_type_idx" ON "email_templates"("orgId", "type");

-- ============================================
-- Email Accounts table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "email_accounts_org_id_idx" ON "email_accounts"("orgId");
CREATE INDEX IF NOT EXISTS "email_accounts_user_id_idx" ON "email_accounts"("userId");

-- ============================================
-- Organizations table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "organizations_plan_idx" ON "organizations"("plan");
CREATE INDEX IF NOT EXISTS "organizations_trial_ends_idx" ON "organizations"("trialEndsAt");

-- ============================================
-- Workflow Executions table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "workflow_executions_workflow_id_idx" ON "workflow_executions"("workflowId");
CREATE INDEX IF NOT EXISTS "workflow_executions_status_idx" ON "workflow_executions"("status");
CREATE INDEX IF NOT EXISTS "workflow_executions_created_idx" ON "workflow_executions"("createdAt" DESC);

-- ============================================
-- Lead Sequences table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "lead_sequences_lead_id_idx" ON "lead_sequences"("leadId");
CREATE INDEX IF NOT EXISTS "lead_sequences_status_idx" ON "lead_sequences"("status");

-- ============================================
-- Notifications table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "notifications_user_id_idx" ON "notifications"("userId");
CREATE INDEX IF NOT EXISTS "notifications_read_idx" ON "notifications"("read");
CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "notifications"("userId", "read");

-- ============================================
-- Webhooks table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "webhooks_org_id_idx" ON "webhooks"("orgId");
CREATE INDEX IF NOT EXISTS "webhooks_active_idx" ON "webhooks"("isActive");

-- ============================================
-- Sources table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "sources_org_id_idx" ON "sources"("orgId");
CREATE INDEX IF NOT EXISTS "sources_type_idx" ON "sources"("type");

-- ============================================
-- Add comments for documentation
-- ============================================
COMMENT ON INDEX "users_email_idx" IS 'Fast lookup of users by email for authentication';
COMMENT ON INDEX "users_org_id_idx" IS 'Fast lookup of users within an organization';
COMMENT ON INDEX "leads_org_status_idx" IS 'Composite index for filtering leads by org and status';
COMMENT ON INDEX "leads_org_created_idx" IS 'Composite index for sorting leads by creation date within org';
COMMENT ON INDEX "workflows_org_active_idx" IS 'Composite index for fetching active workflows by org';