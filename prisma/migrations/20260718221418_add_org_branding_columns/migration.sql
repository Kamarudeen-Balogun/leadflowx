-- Add public capture-page branding columns to organizations.
-- These back the link-in-bio / QR landing / embed-widget branding feature.
-- All nullable; resolveBranding() supplies defaults when null.
ALTER TABLE "organizations" ADD COLUMN "brandLogoUrl" TEXT;
ALTER TABLE "organizations" ADD COLUMN "brandColor" TEXT;
ALTER TABLE "organizations" ADD COLUMN "brandHeadline" TEXT;
ALTER TABLE "organizations" ADD COLUMN "brandSubtext" TEXT;
ALTER TABLE "organizations" ADD COLUMN "brandButtonLabel" TEXT;
