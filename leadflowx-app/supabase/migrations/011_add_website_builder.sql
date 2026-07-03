-- Website Builder Tables
-- Run this migration to add website builder functionality

-- Create websites table
CREATE TABLE IF NOT EXISTS websites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  subdomain TEXT NOT NULL UNIQUE,
  description TEXT,
  fields TEXT NOT NULL DEFAULT '[]',
  webhook_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  views INTEGER NOT NULL DEFAULT 0,
  submissions INTEGER NOT NULL DEFAULT 0,
  organization_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create website_submissions table
CREATE TABLE IF NOT EXISTS website_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  website_id UUID NOT NULL REFERENCES websites(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_websites_organization_id ON websites(organization_id);
CREATE INDEX IF NOT EXISTS idx_websites_subdomain ON websites(subdomain);
CREATE INDEX IF NOT EXISTS idx_websites_status ON websites(status);
CREATE INDEX IF NOT EXISTS idx_website_submissions_website_id ON website_submissions(website_id);
CREATE INDEX IF NOT EXISTS idx_website_submissions_created_at ON website_submissions(created_at);

-- Enable Row Level Security (RLS)
ALTER TABLE websites ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_submissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for websites
CREATE POLICY "Users can view their own websites"
  ON websites FOR SELECT
  USING (
    organization_id IN (
      SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own websites"
  ON websites FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
    )
  );

CREATE POLICY "Users can update their own websites"
  ON websites FOR UPDATE
  USING (
    organization_id IN (
      SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own websites"
  ON websites FOR DELETE
  USING (
    organization_id IN (
      SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
    )
  );

-- RLS Policies for website_submissions
CREATE POLICY "Users can view their website submissions"
  ON website_submissions FOR SELECT
  USING (
    website_id IN (
      SELECT id FROM websites WHERE organization_id IN (
        SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
      )
    )
  );

CREATE POLICY "Users can insert their website submissions"
  ON website_submissions FOR INSERT
  WITH CHECK (
    website_id IN (
      SELECT id FROM websites WHERE organization_id IN (
        SELECT "organizationId" FROM users WHERE auth.uid() = auth.uid()
      )
    )
  );