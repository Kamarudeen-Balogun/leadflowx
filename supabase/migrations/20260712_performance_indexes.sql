-- Performance indexes for LeadFlowX
-- Run this migration to add indexes for better query performance

-- ============================================
-- Users table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_organization_id_idx" ON "users"("organizationId");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");
CREATE INDEX IF NOT EXISTS "users_org_role_idx" ON "users"("organizationId", "role");

-- ============================================
-- Leads table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "leads_organization_id_idx" ON "leads"("organizationId");
CREATE INDEX IF NOT EXISTS "leads_pipeline_stage_idx" ON "leads"("pipelineStage");
CREATE INDEX IF NOT EXISTS "leads_created_at_idx" ON "leads"("createdAt");
CREATE INDEX IF NOT EXISTS "leads_email_idx" ON "leads"("email");
CREATE INDEX IF NOT EXISTS "leads_org_stage_idx" ON "leads"("organizationId", "pipelineStage");
CREATE INDEX IF NOT EXISTS "leads_org_created_idx" ON "leads"("organizationId", "createdAt" DESC);

-- ============================================
-- Workflows table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "workflows_organization_id_idx" ON "workflows"("organizationId");
CREATE INDEX IF NOT EXISTS "workflows_is_active_idx" ON "workflows"("isActive");
CREATE INDEX IF NOT EXISTS "workflows_org_active_idx" ON "workflows"("organizationId", "isActive");
CREATE INDEX IF NOT EXISTS "workflows_trigger_type_idx" ON "workflows"("triggerType");

-- ============================================
-- Email Templates table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "email_templates_organization_id_idx" ON "email_templates"("organizationId");
CREATE INDEX IF NOT EXISTS "email_templates_segment_idx" ON "email_templates"("segment");
CREATE INDEX IF NOT EXISTS "email_templates_is_active_idx" ON "email_templates"("isActive");

-- ============================================
-- Email Accounts table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "email_accounts_organization_id_idx" ON "email_accounts"("organizationId");

-- ============================================
-- Organizations table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "organizations_plan_idx" ON "organizations"("plan");
CREATE INDEX IF NOT EXISTS "organizations_trial_ends_idx" ON "organizations"("trialEndsAt");

-- ============================================
-- Workflow Executions table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "workflow_executions_workflow_id_idx" ON "workflow_executions"("workflowId");
CREATE INDEX IF NOT EXISTS "workflow_executions_lead_id_idx" ON "workflow_executions"("leadId");
CREATE INDEX IF NOT EXISTS "workflow_executions_status_idx" ON "workflow_executions"("status");
CREATE INDEX IF NOT EXISTS "workflow_executions_created_idx" ON "workflow_executions"("startedAt" DESC);

-- ============================================
-- Notifications table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "notifications_organization_id_idx" ON "notifications"("organizationId");
CREATE INDEX IF NOT EXISTS "notifications_read_idx" ON "notifications"("read");
CREATE INDEX IF NOT EXISTS "notifications_org_read_idx" ON "notifications"("organizationId", "read");

-- ============================================
-- Social Accounts table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "social_accounts_organization_id_idx" ON "social_accounts"("organizationId");
CREATE INDEX IF NOT EXISTS "social_accounts_platform_idx" ON "social_accounts"("platform");

-- ============================================
-- Lead Tags table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "lead_tags_organization_id_idx" ON "lead_tags"("organizationId");

-- ============================================
-- Customer Statuses table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "customer_statuses_organization_id_idx" ON "customer_statuses"("organizationId");

-- ============================================
-- Credits table indexes
-- ============================================
CREATE INDEX IF NOT EXISTS "credits_organization_id_idx" ON "credits"("organizationId");

-- ============================================
-- Add comments for documentation
-- ============================================
COMMENT ON INDEX "users_email_idx" IS 'Fast lookup of users by email for authentication';
COMMENT ON INDEX "users_organization_id_idx" IS 'Fast lookup of users within an organization';
COMMENT ON INDEX "leads_org_stage_idx" IS 'Composite index for filtering leads by org and pipeline stage';
COMMENT ON INDEX "leads_org_created_idx" IS 'Composite index for sorting leads by creation date within org';
COMMENT ON INDEX "workflows_org_active_idx" IS 'Composite index for fetching active workflows by org';