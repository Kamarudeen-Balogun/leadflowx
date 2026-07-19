-- Admin features: lifecycle email templates (rotating variants), usage telemetry,
-- and marketing log -> template linkage.

-- 1. Link marketing sends to the variant that was used (null = hardcoded default).
ALTER TABLE "marketing_email_logs" ADD COLUMN IF NOT EXISTS "templateId" TEXT;
CREATE INDEX IF NOT EXISTS "marketing_email_logs_userId_templateId_idx"
  ON "marketing_email_logs" ("userId", "templateId");

-- 2. Admin-editable lifecycle email variants.
CREATE TABLE IF NOT EXISTS "lifecycle_email_templates" (
  "id"        TEXT PRIMARY KEY,
  "segment"   TEXT NOT NULL,
  "label"     TEXT NOT NULL,
  "subject"   TEXT NOT NULL,
  "body"      TEXT NOT NULL,
  "isActive"  BOOLEAN NOT NULL DEFAULT true,
  "weight"    INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "lifecycle_email_templates_segment_idx"
  ON "lifecycle_email_templates" ("segment");
CREATE INDEX IF NOT EXISTS "lifecycle_email_templates_segment_isActive_idx"
  ON "lifecycle_email_templates" ("segment", "isActive");

-- 3. Product-usage telemetry.
CREATE TABLE IF NOT EXISTS "usage_events" (
  "id"             TEXT PRIMARY KEY,
  "userId"         TEXT,
  "organizationId" TEXT,
  "event"          TEXT NOT NULL,
  "path"           TEXT,
  "label"          TEXT,
  "metadata"       TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "usage_events_event_idx" ON "usage_events" ("event");
CREATE INDEX IF NOT EXISTS "usage_events_createdAt_idx" ON "usage_events" ("createdAt");
CREATE INDEX IF NOT EXISTS "usage_events_organizationId_idx" ON "usage_events" ("organizationId");
CREATE INDEX IF NOT EXISTS "usage_events_event_createdAt_idx" ON "usage_events" ("event", "createdAt");
CREATE INDEX IF NOT EXISTS "usage_events_label_idx" ON "usage_events" ("label");

-- 4. RLS lockdown (consistent with migration 060 — server-only access).
ALTER TABLE "lifecycle_email_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_events" ENABLE ROW LEVEL SECURITY;
