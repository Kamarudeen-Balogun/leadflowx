-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEB_FORM', 'CAMPAIGN', 'LINKEDIN', 'REFERRAL', 'CONFERENCE', 'COLD_OUTREACH', 'WEBHOOK', 'MAKE_COM', 'API', 'FACEBOOK_ADS', 'INSTAGRAM_ADS', 'GOOGLE_ADS', 'LINKEDIN_ADS', 'CHAT_WIDGET', 'EMAIL_INBOUND', 'LINKEDIN_ORGANIC', 'OTHER');

-- CreateEnum
CREATE TYPE "PipelineStage" AS ENUM ('INBOUND', 'AI_QUALIFYING', 'HIGH_INTENT', 'READY_FOR_HUMAN', 'CLOSED_WON', 'CLOSED_LOST');

-- CreateEnum
CREATE TYPE "AgentType" AS ENUM ('WEB_SCRAPER', 'INTENT_SCORER', 'OUTREACH_DRAFTER');

-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT,
    "industry" TEXT,
    "companySize" TEXT,
    "revenue" TEXT,
    "techStack" TEXT NOT NULL DEFAULT '[]',
    "location" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "title" TEXT,
    "company" TEXT,
    "location" TEXT,
    "linkedin" TEXT,
    "bio" TEXT,
    "notes" TEXT,
    "industry" TEXT,
    "companySize" TEXT,
    "companyWebsite" TEXT,
    "interests" TEXT,
    "source" "LeadSource" NOT NULL DEFAULT 'WEB_FORM',
    "pipelineStage" "PipelineStage" NOT NULL DEFAULT 'INBOUND',
    "intentScore" INTEGER NOT NULL DEFAULT 0,
    "aiContextSummary" TEXT,
    "aiSignals" TEXT NOT NULL DEFAULT '[]',
    "aiResearchData" TEXT,
    "aiBio" TEXT,
    "outreachSubject" TEXT,
    "outreachBody" TEXT,
    "outreachConfidence" INTEGER,
    "aiProcessing" BOOLEAN NOT NULL DEFAULT false,
    "earnings" DOUBLE PRECISION,
    "closedAt" TIMESTAMP(3),
    "unsubscribed" BOOLEAN NOT NULL DEFAULT false,
    "unsubscribedAt" TIMESTAMP(3),
    "lastActive" TIMESTAMP(3),
    "allSources" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT,
    "campaignId" TEXT,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'general',
    "channel" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "leadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "data" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leadId" TEXT NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_actions" (
    "id" TEXT NOT NULL,
    "agentType" "AgentType" NOT NULL,
    "action" TEXT NOT NULL,
    "status" "ActionStatus" NOT NULL DEFAULT 'PENDING',
    "input" TEXT,
    "output" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "leadId" TEXT NOT NULL,

    CONSTRAINT "agent_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "duplicate_leads" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "title" TEXT,
    "company" TEXT,
    "location" TEXT,
    "linkedin" TEXT,
    "source" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "campaignId" TEXT,
    "rawData" TEXT,
    "matchedLeadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "duplicate_leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_configs" (
    "id" TEXT NOT NULL,
    "agentType" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "autoRun" BOOLEAN NOT NULL DEFAULT false,
    "lastRunAt" TIMESTAMP(3),
    "runCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_sequences" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "sendMode" TEXT NOT NULL DEFAULT 'automated',
    "templateStyle" TEXT NOT NULL DEFAULT 'professional',
    "intervalValue" INTEGER NOT NULL DEFAULT 2,
    "intervalUnit" TEXT NOT NULL DEFAULT 'days',
    "emailAccountId" TEXT,
    "senderName" TEXT,
    "senderTitle" TEXT,
    "senderCompany" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sequence_emails" (
    "id" TEXT NOT NULL,
    "sequenceId" TEXT NOT NULL,
    "step" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "htmlBody" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "intervalValue" INTEGER,
    "intervalUnit" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "trackingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sequence_emails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_replies" (
    "id" TEXT NOT NULL,
    "sequenceEmailId" TEXT,
    "leadId" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "fromName" TEXT,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "sentiment" TEXT,
    "confidence" INTEGER,
    "summary" TEXT,
    "suggestedAction" TEXT,
    "urgency" TEXT,
    "keyPoints" TEXT,
    "analyzed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_replies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_accounts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'smtp',
    "smtpHost" TEXT,
    "smtpPort" INTEGER,
    "smtpUser" TEXT,
    "smtpPass" TEXT,
    "imapHost" TEXT,
    "imapPort" INTEGER,
    "imapUser" TEXT,
    "imapPass" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "dailyLimit" INTEGER NOT NULL DEFAULT 500,
    "emailsSentToday" INTEGER NOT NULL DEFAULT 0,
    "lastResetAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unsubscribes" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "leadId" TEXT,
    "reason" TEXT,
    "unsubscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unsubscribes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "leadId" TEXT,
    "data" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "process_queue" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "enqueuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "process_queue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leads_email_key" ON "leads"("email");

-- CreateIndex
CREATE INDEX "leads_source_idx" ON "leads"("source");

-- CreateIndex
CREATE INDEX "leads_pipelineStage_idx" ON "leads"("pipelineStage");

-- CreateIndex
CREATE INDEX "leads_campaignId_idx" ON "leads"("campaignId");

-- CreateIndex
CREATE INDEX "events_leadId_idx" ON "events"("leadId");

-- CreateIndex
CREATE INDEX "agent_actions_leadId_idx" ON "agent_actions"("leadId");

-- CreateIndex
CREATE INDEX "agent_actions_agentType_idx" ON "agent_actions"("agentType");

-- CreateIndex
CREATE INDEX "agent_actions_status_idx" ON "agent_actions"("status");

-- CreateIndex
CREATE INDEX "duplicate_leads_email_idx" ON "duplicate_leads"("email");

-- CreateIndex
CREATE INDEX "duplicate_leads_createdAt_idx" ON "duplicate_leads"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "agent_configs_agentType_key" ON "agent_configs"("agentType");

-- CreateIndex
CREATE INDEX "email_sequences_leadId_idx" ON "email_sequences"("leadId");

-- CreateIndex
CREATE INDEX "email_sequences_status_idx" ON "email_sequences"("status");

-- CreateIndex
CREATE UNIQUE INDEX "sequence_emails_trackingId_key" ON "sequence_emails"("trackingId");

-- CreateIndex
CREATE INDEX "sequence_emails_sequenceId_idx" ON "sequence_emails"("sequenceId");

-- CreateIndex
CREATE INDEX "sequence_emails_trackingId_idx" ON "sequence_emails"("trackingId");

-- CreateIndex
CREATE INDEX "email_replies_leadId_idx" ON "email_replies"("leadId");

-- CreateIndex
CREATE INDEX "email_replies_sequenceEmailId_idx" ON "email_replies"("sequenceEmailId");

-- CreateIndex
CREATE INDEX "email_replies_analyzed_idx" ON "email_replies"("analyzed");

-- CreateIndex
CREATE UNIQUE INDEX "email_accounts_email_key" ON "email_accounts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "unsubscribes_email_key" ON "unsubscribes"("email");

-- CreateIndex
CREATE INDEX "unsubscribes_email_idx" ON "unsubscribes"("email");

-- CreateIndex
CREATE UNIQUE INDEX "app_settings_key_key" ON "app_settings"("key");

-- CreateIndex
CREATE INDEX "notifications_type_idx" ON "notifications"("type");

-- CreateIndex
CREATE INDEX "notifications_read_idx" ON "notifications"("read");

-- CreateIndex
CREATE UNIQUE INDEX "process_queue_leadId_key" ON "process_queue"("leadId");

-- CreateIndex
CREATE INDEX "process_queue_status_idx" ON "process_queue"("status");

-- CreateIndex
CREATE INDEX "process_queue_priority_idx" ON "process_queue"("priority");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_actions" ADD CONSTRAINT "agent_actions_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sequence_emails" ADD CONSTRAINT "sequence_emails_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "email_sequences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_replies" ADD CONSTRAINT "email_replies_sequenceEmailId_fkey" FOREIGN KEY ("sequenceEmailId") REFERENCES "sequence_emails"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_replies" ADD CONSTRAINT "email_replies_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unsubscribes" ADD CONSTRAINT "unsubscribes_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "process_queue" ADD CONSTRAINT "process_queue_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

