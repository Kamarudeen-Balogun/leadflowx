-- CreateTable
CREATE TABLE "sent_emails" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "leadId" TEXT,
    "emailAccountId" TEXT,
    "trackingId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "providerId" TEXT,
    "subject" TEXT,
    "toEmail" TEXT NOT NULL,
    "isTest" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sent_emails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sent_emails_trackingId_key" ON "sent_emails"("trackingId");

-- CreateIndex
CREATE UNIQUE INDEX "sent_emails_messageId_key" ON "sent_emails"("messageId");

-- CreateIndex
CREATE INDEX "sent_emails_organizationId_idx" ON "sent_emails"("organizationId");

-- CreateIndex
CREATE INDEX "sent_emails_leadId_idx" ON "sent_emails"("leadId");

-- CreateIndex
CREATE INDEX "sent_emails_messageId_idx" ON "sent_emails"("messageId");
