-- CreateTable
CREATE TABLE IF NOT EXISTS "ad_sessions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adPlatform" TEXT NOT NULL DEFAULT 'none',
    "creditsToGrant" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),

    CONSTRAINT "ad_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ad_sessions_organizationId_idx" ON "ad_sessions"("organizationId");
CREATE INDEX IF NOT EXISTS "ad_sessions_issuedAt_idx" ON "ad_sessions"("issuedAt");

-- RLS: server-only access (consistent with other tables)
ALTER TABLE "ad_sessions" ENABLE ROW LEVEL SECURITY;
