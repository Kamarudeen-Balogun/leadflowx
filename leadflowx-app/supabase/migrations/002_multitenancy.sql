-- Multi-tenancy migration
-- Adds organization_id to all tables, User model, subscription fields

-- Add organization_id to existing tables
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "duplicate_leads" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "agent_configs" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "email_sequences" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "unsubscribes" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;

-- Add subscription fields to organizations
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "plan" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3);
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "subscriptionEndsAt" TIMESTAMP(3);
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "maxLeads" INTEGER NOT NULL DEFAULT 50;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "maxEmailAccounts" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "maxSubAccounts" INTEGER NOT NULL DEFAULT 0;

-- Create users table
CREATE TABLE IF NOT EXISTS "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "role" TEXT NOT NULL DEFAULT 'owner',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "avatarUrl" TEXT,
    "lastLoginAt" TIMESTAMP(3),
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "users_organizationId_idx" ON "users"("organizationId");
CREATE INDEX IF NOT EXISTS "leads_organizationId_idx" ON "leads"("organizationId");
CREATE INDEX IF NOT EXISTS "campaigns_organizationId_idx" ON "campaigns"("organizationId");
CREATE INDEX IF NOT EXISTS "duplicate_leads_organizationId_idx" ON "duplicate_leads"("organizationId");
CREATE INDEX IF NOT EXISTS "agent_configs_organizationId_idx" ON "agent_configs"("organizationId");
CREATE INDEX IF NOT EXISTS "email_sequences_organizationId_idx" ON "email_sequences"("organizationId");
CREATE INDEX IF NOT EXISTS "email_accounts_organizationId_idx" ON "email_accounts"("organizationId");
CREATE INDEX IF NOT EXISTS "unsubscribes_organizationId_idx" ON "unsubscribes"("organizationId");
CREATE INDEX IF NOT EXISTS "app_settings_organizationId_idx" ON "app_settings"("organizationId");
CREATE INDEX IF NOT EXISTS "notifications_organizationId_idx" ON "notifications"("organizationId");

-- Unique constraints
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "organizations_stripeCustomerId_key" ON "organizations"("stripeCustomerId");
CREATE UNIQUE INDEX IF NOT EXISTS "leads_email_organizationId_key" ON "leads"("email", "organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "email_accounts_email_organizationId_key" ON "email_accounts"("email", "organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "app_settings_key_organizationId_key" ON "app_settings"("key", "organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "agent_configs_agentType_organizationId_key" ON "agent_configs"("agentType", "organizationId");

-- Foreign keys (drop existing first to avoid conflicts)
DO $$ BEGIN
    ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_organizationId_fkey";
    ALTER TABLE "leads" DROP CONSTRAINT IF EXISTS "leads_organizationId_fkey";
    ALTER TABLE "campaigns" DROP CONSTRAINT IF EXISTS "campaigns_organizationId_fkey";
END $$;

ALTER TABLE "users" ADD CONSTRAINT "users_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "leads" ADD CONSTRAINT "leads_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
