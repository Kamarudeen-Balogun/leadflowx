# LeadFlowX Project TODO

> **Project:** LeadFlowX - Autonomous AI-Powered B2B CRM
> **Challenge:** IBM AI Builders Challenge
> **Status:** Production Ready — Deployed on Vercel

---

## ✅ Completed Features

### Phase 1: Foundation & Architecture
- [x] Database schema with all tables (Lead, Organization, Campaign, Event, AgentAction, etc.)
- [x] Next.js 16 project with TypeScript strict mode
- [x] Tailwind CSS v4 with design tokens
- [x] Prisma ORM v6 with Supabase PostgreSQL
- [x] Environment variables configuration
- [x] GitHub Actions CI/CD pipeline
- [x] Schema migration automation via Supabase CLI

### Phase 2: Core UI Components
- [x] Sidebar with navigation (desktop icon bar, mobile bottom nav)
- [x] TopNav with search, notifications, new lead button
- [x] GlassCard, Button, StatusBadge, Toggle components
- [x] Dashboard with KPIs, chart, queue control
- [x] Kanban Pipeline with stage popups (no infinite scroll)
- [x] Lead Detail View with AI intelligence
- [x] AI Agents management page
- [x] Email Setup page with IMAP auto-detect
- [x] Settings page with subscription management
- [x] Duplicates page
- [x] Light/Dark mode toggle
- [x] Skeleton loading animations
- [x] Search with dropdown results
- [x] Copy to clipboard with feedback
- [x] Silent refresh (no page reload on lead creation)
- [x] Last Memory (form data + scroll position persistence)
- [x] Toast notifications for user feedback
- [x] Error boundaries on all route segments

### Phase 3: Backend & AI Integration
- [x] Multi-source lead ingestion (10 source types)
- [x] Source normalizer with field mapping
- [x] Cross-source deduplication and smart merge
- [x] AI-first enrichment (tries AI before crawling)
- [x] Modal web crawling with health checks
- [x] Intent scoring (0-100)
- [x] Outreach drafting
- [x] Processing queue with auto-process
- [x] SMTP email sending with tracking IDs
- [x] Email sequences with manual/automated modes
- [x] IMAP email reply listener (background)
- [x] Sentiment analysis for replies
- [x] Response viewer popup
- [x] Auto-actions based on sentiment
- [x] Notification system with unread count
- [x] API key authentication (proxy middleware)
- [x] Encrypted SMTP credentials (AES-256)

### Phase 4: SaaS Transformation
- [x] Supabase Auth (signup, login, email confirmation, password reset)
- [x] Multi-tenant architecture (organization_id on all tables)
- [x] Row-level security policies (16 tables)
- [x] Password strength validation with visual indicator
- [x] Forgot password flow with email verification
- [x] Landing page with login/signup modals
- [x] Pricing page (3 tiers: Free, Monthly, Yearly)
- [x] Legal pages (Privacy Policy, Terms of Service, Cookie Policy)
- [x] Subscription/billing page
- [x] Trial expiry handling (redirects to subscription)
- [x] Rate limiting (Upstash Redis, distributed)
- [x] Security headers (HSTS, X-Frame-Options, XSS protection)
- [x] Resend integration for branded emails
- [x] BullMQ distributed task queue
- [x] Vercel Cron Jobs for background tasks
- [x] Mobile responsiveness (bottom nav, responsive tables)
- [x] Playwright visual regression tests (11 passing)
- [x] Screenshot capture script for all pages

---

## 🚧 In Progress / Recent Fixes

### Email Sequence Interval Fix
- [x] Fix email sending sequence interval defaulting to one day instead of 5 minutes
  - Issue: Default interval was hardcoded to 2 days in multiple places
  - Files fixed:
    - `leadflowx-app/src/app/pipeline/page.tsx` - Changed from 2 days to 5 minutes
    - `leadflowx-app/src/app/leads/[id]/page.tsx` - Changed default to 5 minutes
    - `leadflowx-app/src/app/api/leads/[id]/sequence/route.ts` - Changed default to 5 minutes
  - The `getIntervalMs` function in `sequence-processor.ts` already correctly handles minutes, hours, and days

### Website Builder & Landing Page Generator
- [x] Create WebsiteBuilderModal component with wizard flow
- [x] Add Website and WebsiteSubmission models to database schema
- [x] Create API endpoints for website management (GET, POST, PUT, DELETE)
- [x] Create publish/unpublish API endpoint
- [x] Create form submission API endpoint
- [x] Create landing page component with dynamic subdomain routing
- [x] Form builder with field mapping to webhook
- [x] Landing page preview functionality
- [x] Publish to subdomain functionality

---

## Remaining Work

### Pre-Production Cleanup
- [ ] Remove all debug console.log statements from production code
- [ ] Remove sensitive data from logs (session cookies, tokens, passwords, user IDs)
- [ ] Keep only error-level logging for production (console.error for failures)
- [ ] Audit all API routes for debug logging

### Testing
- [ ] Unit tests for AI agents (mock AI calls)
- [ ] Integration tests for API endpoints
- [ ] E2E tests for key user flows (signup to close)
- [ ] Load testing for queue processor

### Documentation
- [ ] API documentation (OpenAPI/Swagger)
- [ ] User manual (getting started guide)
- [ ] Deployment guide (Vercel + Supabase setup)
- [ ] Video walkthrough

---

## 🎯 Post-MVP Features (Prioritized)

### 1. Website Builder & Landing Page Generator
**Priority:** High - Enables non-technical users to generate leads

- [ ] Create website builder feature
- [ ] Allow users to generate simple interactive landing pages with:
  - [ ] Icons, pictures, and visual elements
  - [ ] Customizable layouts
  - [ ] Brand color customization
- [ ] Form builder that automatically connects to user's webhook
- [ ] Form inputs automatically formatted to match webhook requirements
- [ ] Compulsory fields: email and name (with validation)
- [ ] Lead data immediately pushed to user's account when form is submitted
- [ ] Support for multiple form field types:
  - [ ] Text input
  - [ ] Email input
  - [ ] Phone input
  - [ ] Dropdown/select
  - [ ] Checkbox
  - [ ] Radio buttons
  - [ ] Textarea

### 2. Automated Customer Journey Workflows
**Priority:** High - Core value proposition for LeadFlowX

- [ ] Create workflow templates for common business scenarios:
  - [ ] **Gym Membership** (example use case):
    - [ ] Sign-up → Welcome message from coach
    - [ ] Subscription purchase → Move to VIP status
    - [ ] Regular interval updates (tips, reminders)
    - [ ] Subscription expiry reminder (1 month before)
    - [ ] Post-expiry re-subscription message
    - [ ] Status tracking: Regular → VIP → Regular
  - [ ] **Real Estate**:
    - [ ] Property inquiry → Initial response
    - [ ] Follow-up sequence based on engagement
    - [ ] Open house reminders
    - [ ] Price drop notifications
  - [ ] **E-commerce**:
    - [ ] Cart abandonment → Recovery sequence
    - [ ] Post-purchase → Thank you + review request
    - [ ] Re-engagement for inactive customers
  - [ ] **Consulting/Services**:
    - [ ] Inquiry → Discovery call booking
    - [ ] Follow-up with case studies
    - [ ] Proposal sent → Nurturing sequence
- [ ] Workflow automation engine:
  - [ ] Trigger-based email sequences
  - [ ] Status-based transitions
  - [ ] Interval-based follow-ups
  - [ ] Conditional logic (if/else branches)
- [ ] Customer status management:
  - [ ] Custom status definitions per user
  - [ ] Auto-status updates based on actions
  - [ ] Status-based segmentation

### 3. Non-Technical User Lead Generation
**Priority:** High - Remove technical barriers

- [ ] Webhook-less lead ingestion:
  - [ ] Embedded form code (JavaScript snippet)
  - [ ] No coding required for integration
  - [ ] Drag-and-drop form builder
- [ ] Zapier/Make.com integration:
  - [ ] Pre-built integrations
  - [ ] One-click connection
- [ ] Email-to-lead conversion:
  - [ ] Forward leads to dedicated email address
  - [ ] Auto-extract info from email body
- [ ] Social media lead forms:
  - [ ] Facebook/Instagram lead ads integration
  - [ ] LinkedIn lead gen forms

### 4. Advanced Analytics Dashboard
**Priority:** Medium

- [ ] Lead source analysis
- [ ] Email open/click rates
- [ ] Conversion funnel visualization
- [ ] ROI tracking
- [ ] Team performance metrics

### 5. Custom Agent Creation
**Priority:** Medium

- [ ] AI agent configuration UI
- [ ] Custom prompt templates
- [ ] Agent behavior settings
- [ ] Multi-agent workflows

### 6. Calendar Integration
**Priority:** Medium

- [ ] Scheduling integration (Calendly-style)
- [ ] Availability settings
- [ ] Timezone handling
- [ ] Calendar sync

### 7. Communication Channel Expansion
**Priority:** Medium

- [ ] Slack/Teams notifications
- [ ] SMS notifications
- [ ] WhatsApp integration
- [ ] Push notifications

### 8. Email Template Editor
**Priority:** Medium

- [ ] Visual email builder
- [ ] Template library
- [ ] Personalization variables
- [ ] A/B testing support

### 9. CRM Integrations
**Priority:** Low

- [ ] Salesforce integration
- [ ] HubSpot integration
- [ ] Zoho CRM integration

### 10. LinkedIn Automation
**Priority:** Low

- [ ] Connection requests
- [ ] InMail automation
- [ ] Profile scraping

---

## Deployment

### Vercel Setup

1. Import project from GitHub
2. Add environment variables (see `.env.example`)
3. Deploy

Vercel handles:
- Auto-scaling (serverless functions)
- Edge caching (static assets)
- SSL certificates
- Custom domains

### Background Tasks

Vercel Cron Jobs run every 2-5 minutes:
- Queue processor: `/api/cron/process-queue` (every 2 min)
- Email listener: `/api/cron/check-email-replies` (every 5 min)

### Database Migrations

GitHub Actions auto-push migrations to Supabase on every commit to `main` or `preview` branches.

---

## Environment Variables

See `.env.example` for full list. Required for production:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
RESEND_API_KEY
RESEND_FROM_EMAIL
ENCRYPTION_KEY
API_SECRET
NEXT_PUBLIC_API_SECRET
NEXT_PUBLIC_APP_URL
AWS_BASE_URL
AWS_API_KEY
AWS_MODEL
```

---

## Quick Commands

```bash
npm run dev          # Start dev server (localhost:3000)
npm run build        # Production build
npm run db:reset     # Reset database (use --yes to confirm)
npm run db:studio    # Open Prisma Studio
npx playwright test  # Run visual tests
npx tsx scripts/capture-screenshots.ts  # Capture page screenshots
```

---

## Project Stats

- **Total Features:** 65+
- **API Endpoints:** 34
- **Database Tables:** 16 (added Website, WebsiteSubmission)
- **Source Types:** 10
- **Lines of Code:** ~20,000

---

## Website Builder API Reference

### Endpoints

#### GET /api/websites
Get all websites for the current organization.

**Headers:**
- `x-organization-id`: Organization ID

**Response (200):**
```json
[
  {
    "id": "cmq...",
    "name": "Contact Form",
    "subdomain": "contact",
    "description": "Contact us form",
    "fields": "[...]",
    "webhookUrl": "https://...",
    "status": "draft",
    "views": 0,
    "submissions": 0,
    "createdAt": "2026-07-02T...",
    "updatedAt": "2026-07-02T..."
  }
]
```

#### POST /api/websites
Create a new website.

**Body:**
```json
{
  "name": "Contact Form",
  "subdomain": "contact",
  "description": "Contact us form",
  "fields": [...],
  "webhookUrl": "https://...",
  "status": "draft"
}
```

#### POST /api/websites/publish
Publish a website to its subdomain.

**Body:**
```json
{
  "id": "cmq...",
  "subdomain": "contact"
}
```

#### POST /api/websites/submit
Submit form data to a published website.

**Body:**
```json
{
  "websiteId": "cmq...",
  "data": {
    "name": "John Doe",
    "email": "john@example.com",
    "company": "Acme Corp"
  }
}
```

#### GET /api/websites/submit?subdomain=contact
Get form configuration for a published website.

---

## Website Builder Modal Usage

```tsx
import { WebsiteBuilderModal } from "@/components/ui/WebsiteBuilderModal";

export default function Page() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsModalOpen(true)}>Create Website</Button>
      <WebsiteBuilderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={(website) => console.log("Saved:", website)}
      />
    </>
  );
}
```

---

## Database Schema

### Website Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| name | String | Website name |
| subdomain | String | Unique subdomain |
| description | String? | Website description |
| fields | String | JSON array of form fields |
| webhookUrl | String? | Webhook URL |
| status | String | draft/published |
| publishedAt | DateTime? | When published |
| views | Int | Page views count |
| submissions | Int | Form submissions count |
| createdAt | DateTime | Creation timestamp |
| updatedAt | DateTime | Last update timestamp |

### WebsiteSubmission Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| websiteId | String | Foreign key to Website |
| data | String | JSON form data |
| ipAddress | String? | Visitor IP |
| userAgent | String? | Browser user agent |
| createdAt | DateTime | Submission timestamp |

---

*Last updated: July 2, 2026*