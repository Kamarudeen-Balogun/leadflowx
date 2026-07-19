# LeadFlowX Project TODO

> **Project:** LeadFlowX - Autonomous AI-Powered B2B CRM
> **Challenge:** IBM AI Builders Challenge
> **Status:** Production Ready — Deployed on Vercel
> **Solo Developer:** No funding, FREE tools only, Mobile-first

---

## 📚 Documentation References

- **[Production Readiness Analysis](./docs/PRODUCTION_READINESS_ANALYSIS.md)** - Full analysis for when funding is available
- **[Solo Developer Roadmap](./docs/SOLO_DEVELOPER_ROADMAP.md)** - Current realistic roadmap (FREE tools only)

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
- [x] Response viewer popup
- [x] Notification system with unread count
- [x] API key authentication (proxy middleware)
- [x] Encrypted SMTP credentials (AES-256)

### Phase 4: SaaS Transformation
- [x] Supabase Auth (signup, login, email confirmation, password reset)
- [x] Multi-tenant architecture (organization_id on all tables)
- [x] Row-level security policies (16 tables)
- [x] Password strength validation with visual indicator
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
- [x] Mobile notification panel (50% height, smooth scrolling)
- [x] Google AdSense integration (ads.txt configured)

### Phase 5: Website Builder & Landing Page Generator
- [x] Create WebsiteBuilderModal component with wizard flow
- [x] Add Website and WebsiteSubmission models to database schema
- [x] Create API endpoints for website management (GET, POST, PUT, DELETE)
- [x] Create publish/unpublish API endpoint
- [x] Create form submission API endpoint
- [x] Create landing page component with dynamic subdomain routing
- [x] Form builder with field mapping to webhook
- [x] Landing page preview functionality
- [x] Publish to subdomain functionality

### Phase 6: Workflow Engine Foundation
- [x] Add `SocialAccount` model (store OAuth tokens for all platforms)
- [x] Add `Workflow` model (workflow definitions)
- [x] Add `WorkflowStep` model (individual steps in a workflow)
- [x] Add `WorkflowExecution` model (track workflow runs for each lead)
- [x] Add `WorkflowStepExecution` model (track individual step execution)
- [x] Add `CustomerStatus` model (custom status definitions per organization)
- [x] Add `LeadTag` model (tagging system for leads)
- [x] Add `LeadTagRelation` model (many-to-many for leads and tags)
- [x] Add `LeadActivity` model (track all lead activities)
- [x] Create workflow execution engine (`/lib/workflow-engine.ts`)
- [x] Implement trigger system (new lead, status change, time-based, manual, tag_added)
- [x] Implement action handlers (send_email, update_status, wait, condition, add_tag, notify, web_request)
- [x] Add workflow pause/resume/stop functionality
- [x] Add workflow templates (Gym, Real Estate, E-commerce, Consulting)
- [x] Create Workflows page (`/app/workflows/page.tsx`)
- [x] Create workflow templates gallery
- [x] Add workflow execution history view
- [x] Add Workflows link to navigation sidebar

### Phase 7: Social Media Lead Acquisition
- [x] LinkedIn OAuth flow and token storage
- [x] LinkedIn connection import
- [x] LinkedIn profile scraping
- [x] Twitter/X OAuth flow and token storage
- [x] Twitter hashtag/keyword monitoring
- [x] Twitter auto-engagement (like, follow, DM)
- [x] Twitter lead generation from tweets

### Recent Hardening (July 2026)
- [x] Full **/notifications** page — category filter (Replies, Leads, Emails, Automation, Social, Billing, System), newest/oldest sort, read/unread filter; shared metadata in `src/lib/notification-meta.ts`; "View all" link from the panel
- [x] Email reply detection scoped to **only mail we sent** (message-id match, or sender fallback gated on a prior `SentEmail`); Gmail never marks unrelated inbox mail read; test-reply path guarded on `isTest`
- [x] Test email exercises the exact production send/receive path (parity documented in the send-test route)

---

## 🚧 CURRENT PRIORITY: Human Review System & Mobile-First UI

### PHASE 1: Human Review System (Weeks 1-3)

#### 1.1 Database Schema Updates
- [x] Add `ApprovalRequest` model for human review workflow
- [x] Add `OrganizationSettings` model for manual/automatic toggle
- [x] Add `BusinessProfile` model for business type selection

#### 1.2 Human Review System (Core Feature)
- [x] Create `/lib/approvals.ts` - Approval workflow logic
- [x] Create `/app/api/approvals/route.ts` - List, approve, reject endpoints
- [x] Create `/app/api/approvals/[id]/route.ts` - Single approval operations
- [x] Create `/components/ApprovalQueue.tsx` - Approval queue component
- [x] Create `/components/ui/ApprovalModal.tsx` - Modal for approvals (scrollable)
- [x] Add approval count badge to TopNav
- [x] ~~Create `/app/approvals/page.tsx`~~ - Using modal instead

#### 1.3 Organization Settings Page
- [x] Create `/app/settings/automation/page.tsx` - Manual/Automatic toggle UI
- [x] Create `/app/api/settings/automation/route.ts` - Settings CRUD
- [x] Add visual toggle switches for each automation type
- [x] Add threshold sliders (e.g., "Auto-send if score >= X")

#### 1.4 Audit Logging (Lightweight)
- [x] Create `/lib/audit.ts` - Simple audit log helper
- [x] Log key actions: lead created, email sent, stage changed, deal closed
- [x] Create `/app/settings/audit-log/page.tsx` - View audit logs

---

### PHASE 2: Mobile-First UI Overhaul (Weeks 4-6)

#### 2.1 Mobile Navigation Improvements
- [x] Verify bottom navigation for mobile (already done)
- [x] Add swipe gestures for pipeline cards - SwipeableCard component created
- [x] Add pull-to-refresh on all list pages - PullToRefresh component created
- [x] Optimize touch targets (minimum 44px) - Updated Sidebar and TopNav
- [x] Add haptic feedback for actions - haptic utility created

#### 2.2 Modal System Enhancement
- [x] Create `/components/modals/BaseModal.tsx` - Reusable modal base
- [x] Create `/components/modals/EmailPreviewModal.tsx` - Preview before sending
- [x] Create `/components/modals/ApprovalModal.tsx` - Quick approve/reject
- [x] Add slide-up animation for mobile modals
- [x] Add backdrop blur for modern feel

#### 2.3 Mobile-Optimized Components
- [x] Create `/components/ui/MobileCard.tsx` - Touch-friendly card
- [x] Create `/components/ui/SwipeableCard.tsx` - Swipe actions (already existed)
- [x] Create `/components/ui/MobileSearch.tsx` - Full-screen search
- [x] Create `/components/ui/MobileTable.tsx` - Responsive table with stacked mobile view
- [ ] Add infinite scroll to pipeline (virtual scrolling)

#### 2.4 SEO Pages (Important for Search)
- [x] Create `/app/features/page.tsx` - Features landing page
- [x] Create `/app/industries/page.tsx` - Industry-specific landing pages
- [x] Create `/app/how-it-works/page.tsx` - Step-by-step guide
- [x] Create `/app/about/page.tsx` - About the platform
- [x] Add structured data (JSON-LD) for SEO - Created `/components/seo/StructuredData.tsx`

---

### PHASE 3: Lead Capture for Non-Technical Users (Weeks 7-10)

#### 3.1 Business Type Selection (Onboarding) ✅
- [x] Create `/components/onboarding/BusinessTypeSelector.tsx`
- [x] Add business types (sourced from workflow template categories so a choice maps 1:1 to templates)
- [x] Auto-generate appropriate templates based on selection (workflows gallery honors `?category=`)
- [x] Create `/app/onboarding/business-type/page.tsx` + `/app/api/onboarding/business-type` (upserts `BusinessProfile`, mirrors to `app_settings`)
- [x] Welcome flow routes new users into onboarding (skippable, non-blocking)

#### 3.2 QR Code Generator (FREE)
- [ ] Install `qrcode` package (free, open-source)
- [ ] Create `/lib/qr-generator.ts` - QR code generation
- [ ] Create `/app/capture/qr-code/page.tsx` - QR code dashboard
- [ ] Create `/components/QRCodeDisplay.tsx` - QR code with download
- [ ] Generate printable PDF poster with QR code

#### 3.3 Link-in-Bio Landing Pages (FREE)
- [ ] Create `/app/[subdomain]/page.tsx` - Dynamic subdomain routing
- [ ] Create `/app/api/landing-pages/route.ts` - Landing page CRUD
- [ ] Create `/app/landing-pages/builder/page.tsx` - Visual builder
- [ ] Add templates: Simple Form, Booking Page, Lead Magnet
- [ ] Mobile-first design for all landing pages

#### 3.4 Form Builder (FREE) ✅
- [x] Builder UI at `/settings/lead-capture/forms` (list) + `/settings/lead-capture/forms/[id]` (create/edit)
- [x] Add/remove/reorder fields, edit labels, toggle required (Email locked on), accent color, active state
- [x] Field types: Name, Email, Phone, Company, Job Title, Website, Location, Industry, Message
      (each maps to a canonical lead field via `src/lib/form-schema.ts`; Dropdown/Date/File Upload deferred — not needed for lead capture)
- [x] Create `/app/f/[slug]/page.tsx` - Public form view (reuses capture branding + theme)
- [x] Create `/app/api/forms/submit/[slug]/route.ts` - Form submission (rate-limited, forced WEB_FORM source, delegates to `ingestLead`)
- [x] Add `LeadForm` model + migration; CRUD API at `/api/forms` and `/api/forms/[id]`
- [x] Surfaced from `/settings/lead-capture` via a "Custom forms" card

> Note: implemented as a field-configuration builder (not drag-and-drop) and lives under
> Settings rather than a top-level `/forms/builder`. A form is a presentation + validation
> layer over the existing capture pipeline, so submissions flow through the same
> deduplication/enrichment as QR and widget captures.

#### 3.5 Copy-Paste Widget (FREE)
- [ ] Create `/app/capture/widget/page.tsx` - Widget generator
- [ ] Generate single-line JavaScript embed code
- [ ] Create `/public/widget.js` - Standalone widget script
- [ ] Add widget styles (popup, slide-in, inline)
- [ ] Add exit-intent detection (free, client-side)

---

### PHASE 4: Visual Workflow Builder (Weeks 11-15)

#### 4.1 Workflow Engine Enhancement
- [ ] Refactor `/lib/workflow-engine.ts` - Add more action types
- [ ] Add actions: wait, condition, add_tag, notify, web_request
- [ ] Add triggers: form_submit, stage_change, score_threshold, tag_added
- [ ] Add conditions: if score >= X, if industry = Y, if location = Z

#### 4.2 Visual Workflow Builder UI
- [ ] Create `/app/workflows/builder/page.tsx` - Visual builder page
- [ ] Create `/components/workflow/WorkflowCanvas.tsx` - Drag-and-drop canvas
- [ ] Create `/components/workflow/TriggerNode.tsx` - Trigger blocks
- [ ] Create `/components/workflow/ActionNode.tsx` - Action blocks
- [ ] Create `/components/workflow/ConditionNode.tsx` - Condition blocks
- [ ] Create `/components/workflow/NodePalette.tsx` - Drag palette
- [ ] Use React Flow (free, open-source) for node-based UI

#### 4.3 Pre-Built Templates (By Business Type)
- [ ] Create `/lib/workflow-templates.ts` - Template definitions
- [ ] **Restaurant Template**: Welcome → Menu PDF → Discount offer → Reservation reminder
- [ ] **Salon Template**: Welcome → Service menu → Booking link → Reminder (1 day before)
- [ ] **Gym Template**: Welcome → Free trial offer → Class schedule → Membership offer
- [ ] **Consultant Template**: Welcome → Case studies → Discovery call booking → Follow-up
- [ ] **E-commerce Template**: Welcome → Product recommendations → Cart abandonment → Review request
- [ ] **Real Estate Template**: Property inquiry → Viewing schedule → Follow-up → Offer

---

### PHASE 5: Enhanced Lead Management (Weeks 16-18)

#### 5.1 Lead Activity Timeline
- [ ] Create `/components/lead/ActivityTimeline.tsx`
- [ ] Track: emails sent, opened, clicked, stage changes, notes, calls
- [ ] Add activity filters
- [ ] Create `/app/api/leads/[id]/activities/route.ts`

#### 5.2 Lead Tags System
- [ ] Add `LeadTag` and `LeadTagRelation` models
- [ ] Create `/components/lead/TagManager.tsx`
- [ ] Create `/app/settings/tags/page.tsx` - Tag management
- [ ] Add tag-based filtering
- [ ] Add tag-based workflow triggers

#### 5.3 Lead Notes & Tasks
- [ ] Create `/components/lead/NotesSection.tsx`
- [ ] Create `/components/lead/TasksSection.tsx`
- [ ] Add task due dates and reminders
- [ ] Create `/app/tasks/page.tsx` - Task dashboard

#### 5.4 Lead Scoring Enhancement
- [ ] Add engagement tracking (email opens, clicks)
- [ ] Add behavior scoring (form interactions, page visits)
- [ ] Create `/components/lead/ScoreBreakdown.tsx` - Score explanation
- [ ] Add score history chart

---

### PHASE 6: Communication Hub (Weeks 19-22)

#### 6.1 Unified Inbox
- [ ] Create `/app/inbox/page.tsx` - Unified inbox
- [ ] Create `/components/inbox/InboxList.tsx`
- [ ] Create `/components/inbox/ConversationView.tsx`
- [ ] Create `/components/inbox/ComposeMessage.tsx`

#### 6.2 Email Enhancement
- [ ] Add email templates system
- [ ] Create `/app/settings/email-templates/page.tsx`
- [ ] Add email scheduling (send later)
- [ ] Add email tracking pixels (open tracking)
- [ ] Add link click tracking

#### 6.3 Telegram Integration (FREE)
- [ ] Enhance existing Telegram integration
- [ ] Add Telegram as communication channel
- [ ] Create `/app/settings/telegram/page.tsx` - Telegram setup guide

#### 6.4 WhatsApp Click-to-Chat (FREE)
- [ ] Add WhatsApp click-to-chat links (no API needed)
- [ ] Create `/components/lead/WhatsAppButton.tsx`
- [ ] Track WhatsApp clicks

---

### PHASE 7: Analytics & Reporting (Weeks 23-25)

#### 7.1 Dashboard Enhancement
- [ ] Create `/components/dashboard/ConversionFunnel.tsx`
- [ ] Create `/components/dashboard/SourceBreakdown.tsx`
- [ ] Add date range filters
- [ ] Add comparison (this week vs last week)

#### 7.2 Custom Reports
- [ ] Create `/app/reports/builder/page.tsx`
- [ ] Create `/components/reports/ReportBuilder.tsx`
- [ ] Add report templates
- [ ] Add export to CSV/Excel

#### 7.3 Scheduled Reports (FREE)
- [ ] Create `/app/api/reports/schedule/route.ts`
- [ ] Use Vercel Cron Jobs (free)
- [ ] Email reports weekly/monthly

---

### PHASE 8: Polish & Launch (Weeks 26-28)

#### 8.1 Performance Optimization
- [ ] Audit bundle size
- [ ] Implement lazy loading for all modals
- [ ] Optimize images (WebP, lazy load)
- [ ] Add service worker for offline support
- [ ] Implement virtual scrolling for long lists

#### 8.2 Error Handling
- [ ] Add error boundaries to all pages
- [ ] Create `/app/error.tsx` - Global error page
- [ ] Add user-friendly error messages
- [ ] Add error recovery suggestions

#### 8.3 Onboarding Flow
- [ ] Create `/app/onboarding/welcome/page.tsx`
- [ ] Create `/app/onboarding/business-type/page.tsx`
- [ ] Create `/app/onboarding/import/page.tsx` - Import existing leads
- [ ] Create `/app/onboarding/complete/page.tsx`
- [ ] Add progress indicator

#### 8.4 Help & Documentation
- [ ] Create `/app/help/page.tsx` - Help center
- [ ] Add contextual help tooltips
- [ ] Create getting started guide
- [ ] Add video tutorials (embedded YouTube)

#### 8.5 Testing
- [ ] Write unit tests for approval workflow
- [ ] Write integration tests for lead capture
- [ ] Write E2E tests for critical paths
- [ ] Test on mobile devices
- [ ] Test on slow 3G connection

---

## 🆓 FREE Integrations Only

### Communication (FREE Tiers)
| Service | Free Tier | Use Case |
|---------|-----------|----------|
| Resend | 3,000 emails/month | Transactional emails |
| Telegram Bot | Unlimited | Notifications |
| WhatsApp | Click-to-chat links | Direct messaging |
| Supabase Auth | 50,000 users | Authentication |

### Infrastructure (FREE Tiers)
| Service | Free Tier | Use Case |
|---------|-----------|----------|
| Vercel | 100GB bandwidth | Hosting |
| Supabase | 500MB database | Database |
| Upstash Redis | 10,000 requests/day | Rate limiting |
| Sentry | 5,000 errors/month | Error tracking |
| Modal | $18 free credits | Web crawling |

---

## 📅 Timeline Summary

| Phase | Duration | Focus |
|-------|----------|-------|
| 1 | Weeks 1-3 | Human Review System |
| 2 | Weeks 4-6 | Mobile-First UI |
| 3 | Weeks 7-10 | Lead Capture |
| 4 | Weeks 11-15 | Visual Workflow Builder |
| 5 | Weeks 16-18 | Enhanced Lead Management |
| 6 | Weeks 19-22 | Communication Hub |
| 7 | Weeks 23-25 | Analytics & Reporting |
| 8 | Weeks 26-28 | Polish & Launch |

**Total: 28 weeks (~7 months)**

---

## 🚀 Quick Start Commands

```bash
npm run dev          # Start dev server (localhost:3000)
npm run build        # Production build
npm run db:reset     # Reset database (use --yes to confirm)
npm run db:studio    # Open Prisma Studio
npx playwright test  # Run visual tests
npx tsx scripts/capture-screenshots.ts  # Capture page screenshots
```

---

## 📊 Project Stats

- **Total Features:** 65+
- **API Endpoints:** 34
- **Database Tables:** 16 (adding 7 more)
- **Source Types:** 10
- **Lines of Code:** ~20,000

---

## 🧪 Testing Checklist

Before committing ANY feature:

- [ ] Works on mobile (Chrome DevTools)
- [ ] Works on tablet
- [ ] Works on desktop
- [ ] Works on slow 3G
- [ ] No console errors
- [ ] No TypeScript errors
- [ ] Passes ESLint
- [ ] Accessible (keyboard navigation)
- [ ] Dark mode compatible
- [ ] Loading states present
- [ ] Error states handled

---

## 🎯 Our Competitive Edge

| Competitor | Weakness | Our Edge |
|------------|----------|----------|
| **HubSpot** | Expensive, complex | Free tier, simple UI, AI-powered |
| **Pipedrive** | No free tier, no AI | Free tier + AI enrichment + scoring |
| **Zoho CRM** | Complex setup | 5-minute setup with templates |
| **Salesforce** | Enterprise-only | SMB-friendly, no learning curve |
| **Make.com/Zapier** | Technical | Visual workflow builder for non-techies |

### Unique Selling Points (USPs)
1. **AI-First** - Automatic enrichment, scoring, and outreach drafting
2. **Industry Templates** - "What's your business?" → Pre-configured workflows
3. **Zero-Code Capture** - QR codes, link-in-bio pages, copy-paste forms
4. **Unified Inbox** - All communications in one place
5. **Human-in-the-Loop** - Choose manual or automatic mode
6. **Free Forever Tier** - Generous free tier for small businesses

---

*Last updated: July 19, 2026*
*Author: Solo Developer Roadmap*
