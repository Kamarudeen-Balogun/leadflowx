-- CreateTable
CREATE TABLE IF NOT EXISTS "booking_profiles" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Book a meeting',
    "description" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "slotMinutes" INTEGER NOT NULL DEFAULT 30,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 0,
    "availability" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "booking_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "booking_profiles_userId_key" ON "booking_profiles"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "booking_profiles_slug_key" ON "booking_profiles"("slug");
CREATE INDEX IF NOT EXISTS "booking_profiles_organizationId_idx" ON "booking_profiles"("organizationId");
CREATE INDEX IF NOT EXISTS "booking_profiles_slug_idx" ON "booking_profiles"("slug");

-- CreateTable
CREATE TABLE IF NOT EXISTS "meetings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookingProfileId" TEXT,
    "leadId" TEXT,
    "inviteeName" TEXT NOT NULL,
    "inviteeEmail" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "location" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'confirmed',
    "createdBy" TEXT NOT NULL DEFAULT 'host',
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "meetings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "meetings_organizationId_idx" ON "meetings"("organizationId");
CREATE INDEX IF NOT EXISTS "meetings_userId_idx" ON "meetings"("userId");
CREATE INDEX IF NOT EXISTS "meetings_leadId_idx" ON "meetings"("leadId");
CREATE INDEX IF NOT EXISTS "meetings_startsAt_idx" ON "meetings"("startsAt");

-- Foreign keys
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_bookingProfileId_fkey" FOREIGN KEY ("bookingProfileId") REFERENCES "booking_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE "booking_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "meetings" ENABLE ROW LEVEL SECURITY;
