-- Add landing_page field to websites table
-- This migration adds the landing_page column to store generated HTML content

ALTER TABLE websites 
ADD COLUMN IF NOT EXISTS landing_page TEXT;

-- Create index for landing_page
CREATE INDEX IF NOT EXISTS idx_websites_landing_page ON websites(landing_page);