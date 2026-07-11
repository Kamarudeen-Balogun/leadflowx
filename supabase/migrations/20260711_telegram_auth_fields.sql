-- Add Telegram authentication fields to users table
-- Migration for secure Telegram connection flow

-- Add telegram_chat_id column (unique Telegram chat identifier)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramChatId" TEXT;

-- Add telegram_username column (Telegram @username)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramUsername" TEXT;

-- Add telegram_connected_at column (connection timestamp)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramConnectedAt" TIMESTAMP(3);

-- Add telegram_auth_pending column (pending connection flag)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramAuthPending" BOOLEAN NOT NULL DEFAULT false;

-- Add telegram_auth_token column (one-time secure auth token)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramAuthToken" TEXT;

-- Add telegram_auth_expires column (token expiration timestamp)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "telegramAuthExpires" TIMESTAMP(3);

-- Create index on telegramChatId for faster lookups
CREATE INDEX IF NOT EXISTS "users_telegramChatId_idx" ON "users"("telegramChatId");

-- Create index on telegramAuthToken for auth lookups
CREATE INDEX IF NOT EXISTS "users_telegramAuthToken_idx" ON "users"("telegramAuthToken");

-- Create composite index for auth token validation
CREATE INDEX IF NOT EXISTS "users_telegramAuth_idx" ON "users"("telegramAuthToken", "telegramAuthPending", "telegramAuthExpires");

-- Add comment to document the fields
COMMENT ON COLUMN "users"."telegramChatId" IS 'Unique Telegram chat ID for the connected user';
COMMENT ON COLUMN "users"."telegramUsername" IS 'Telegram @username of the connected account';
COMMENT ON COLUMN "users"."telegramConnectedAt" IS 'Timestamp when Telegram was connected';
COMMENT ON COLUMN "users"."telegramAuthPending" IS 'Flag indicating a pending Telegram connection';
COMMENT ON COLUMN "users"."telegramAuthToken" IS 'One-time secure token for Telegram authentication';
COMMENT ON COLUMN "users"."telegramAuthExpires" IS 'Expiration timestamp for the auth token (5 minutes)';