-- Add Gmail OAuth fields to email_accounts table
ALTER TABLE email_accounts ADD COLUMN IF NOT EXISTS "oauthToken" TEXT;
ALTER TABLE email_accounts ADD COLUMN IF NOT EXISTS "oauthRefreshToken" TEXT;
ALTER TABLE email_accounts ADD COLUMN IF NOT EXISTS "oauthTokenExpiry" TIMESTAMP(3);
