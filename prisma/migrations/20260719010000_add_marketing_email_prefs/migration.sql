-- Marketing/lifecycle email preferences + send log.
-- Transactional email (verification, password reset, welcome) is never gated by
-- these — only segment/digest campaigns are.

-- User-level opt-out + one-click unsubscribe token.
ALTER TABLE "users" ADD COLUMN "marketingOptOut" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "unsubscribeToken" TEXT;

CREATE UNIQUE INDEX "users_unsubscribeToken_key" ON "users"("unsubscribeToken");

-- One row per marketing email sent to a user. Backs send-cooldown and
-- per-segment idempotency checks in the send-segment-emails cron.
CREATE TABLE "marketing_email_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_email_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "marketing_email_logs_userId_idx" ON "marketing_email_logs"("userId");
CREATE INDEX "marketing_email_logs_userId_sentAt_idx" ON "marketing_email_logs"("userId", "sentAt");
CREATE INDEX "marketing_email_logs_userId_segment_sentAt_idx" ON "marketing_email_logs"("userId", "segment", "sentAt");

ALTER TABLE "marketing_email_logs" ADD CONSTRAINT "marketing_email_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
