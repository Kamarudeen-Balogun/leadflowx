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
- [ ] IMAP email reply listener (background)
- [ ] Sentiment analysis for replies
- [x] Response viewer popup
- [ ] Auto-actions based on sentiment
- [x] Notification system with unread count
- [x] API key authentication (proxy middleware)
- [x] Encrypted SMTP credentials (AES-256)

### Phase 4: SaaS Transformation
- [x] Supabase Auth (signup, login, email confirmation, password reset)
- [x] Multi-tenant architecture (organization_id on all tables)
- [x] Row-level security policies (16 tables)
- [x] Password strength validation with visual indicator
- [ ] Forgot password flow with email verification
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

---

## 🚧 In Progress: Full Automation Platform Transformation

### Phase 6: Workflow Engine Foundation (CURRENT PRIORITY)
**Goal:** Build the core workflow engine that powers all automation

- [x] **Database Schema Updates**
  - [x] Add `SocialAccount` model (store OAuth tokens for all platforms)
  - [x] Add `Workflow` model (workflow definitions)
  - [x] Add `WorkflowStep` model (individual steps in a workflow)
  - [x] Add `WorkflowExecution` model (track workflow runs for each lead)
  - [x] Add `WorkflowStepExecution` model (track individual step execution)
  - [x] Add `CustomerStatus` model (custom status definitions per organization)
  - [x] Add `LeadTag` model (tagging system for leads)
  - [x] Add `LeadTagRelation` model (many-to-many for leads and tags)
  - [x] Add `LeadActivity` model (track all lead activities)

- [x] **Workflow Engine Core**
  - [x] Create workflow execution engine (`/lib/workflow-engine.ts`)
  - [x] Implement trigger system (new lead, status change, time-based, manual, tag_added)
  - [x] Implement action handlers (send_email, update_status, wait, condition, add_tag, notify, web_request)
  - [x] Add workflow pause/resume/stop functionality
  - [x] Add workflow templates (Gym, Real Estate, E-commerce, Consulting)

- [x] **Workflow API Endpoints**
  - [x] `GET /api/workflows` - List all workflows
  - [x] `POST /api/workflows` - Create workflow
  - [x] `GET /api/workflows/[id]` - Get single workflow
  - [x] `PUT /api/workflows/[id]` - Update workflow
  - [x] `DELETE /api/workflows/[id]` - Delete workflow
  - [x] `POST /api/workflows/[id]/activate` - Activate workflow
  - [x] `GET /api/workflows/executions` - List workflow executions
  - [x] `POST /api/workflows/trigger` - Manually trigger workflow

- [x] **Workflow UI**
  - [x] Create Workflows page (`/app/workflows/page.tsx`)
  - [x] Create workflow templates gallery
  - [x] Add workflow execution history view
  - [x] Add Workflows link to navigation sidebar
  - [x] Update GlassCard component with onClick support

---

### Phase 7: Social Media Lead Acquisition (FREE Integrations)

#### 7.1 LinkedIn Integration (FREE - OAuth + Basic API)
- [x] **OAuth Connection**
  - [x] Add LinkedIn OAuth flow (`/api/linkedin/oauth`)
  - [x] Store LinkedIn tokens in `SocialAccount` table
  - [x] Handle token refresh

- [x] **Lead Import**
  - [x] Import connections as potential leads (`/api/linkedin/connections`)
  - [x] Parse LinkedIn profile data into lead format
  - [x] Auto-enrich leads from LinkedIn data

- [x] **Profile Scraping** (FREE - Public profiles)
  - [x] Create LinkedIn profile scraper (`/api/linkedin/profile`)
  - [x] Extract: name, title, company, location
  - [x] Handle rate limiting gracefully

#### 7.2 Twitter/X Integration (FREE - OAuth + Basic API) - ✅ PRODUCTION READY
- [x] **OAuth Connection**
  - [x] Add Twitter OAuth flow (`/api/auth/twitter`)
  - [x] Store Twitter tokens in `SocialAccount` table
  - [x] Handle token refresh

- [x] **Lead Generation**
  - [x] Monitor hashtags for potential leads (`/api/twitter/monitor`)
  - [x] Monitor keywords for lead opportunities
  - [x] Track mentions and replies
  - [x] Auto-create leads from engaged users
  - [x] Background monitoring scheduler (`/lib/twitter-monitor.ts`)

- [x] **Auto-Engagement**
  - [x] Auto-like relevant tweets (workflow action)
  - [x] Auto-follow potential leads (workflow action)
  - [x] Send automated DMs to new followers (`/api/twitter/direct-message`)
  - [x] Post tweets from workflows (workflow action)
  - [x] Search Twitter for leads (workflow action)

#### 7.3 Facebook/Instagram Integration (FREE - OAuth + Graph API)
- [ ] **OAuth Connection**
  - [ ] Add Meta OAuth flow (`/api/auth/meta`)
  - [ ] Store Meta tokens in `SocialAccount` table

- [ ] **Lead Import**
  - [ ] Import Facebook page followers
  - [ ] Import Instagram followers
  - [ ] Parse profile data into lead format

- [ ] **Comment Monitoring**
  - [ ] Monitor Facebook page comments
  - [ ] Monitor Instagram post comments
  - [ ] Auto-create leads from engaged users

---

### Phase 8: Workflow Templates (Pre-built Automations)

#### 8.1 Gym/Fitness Automation Template
- [ ] **Trigger:** New lead signs up
- [ ] **Step 1:** Send welcome email from coach
- [ ] **Step 2:** Wait 1 day → Send gym tips
- [ ] **Step 3:** Wait 3 days → Send membership offer
- [ ] **Step 4:** Wait 7 days → Follow-up call reminder
- [ ] **Condition:** If subscription purchased → Move to VIP status
- [ ] **Condition:** If subscription expiring → Send renewal reminder

#### 8.2 Real Estate Automation Template
- [ ] **Trigger:** Property inquiry received
- [ ] **Step 1:** Send property details email
- [ ] **Step 2:** Wait 2 hours → Send viewing schedule options
- [ ] **Step 3:** Wait 1 day → Follow-up call
- [ ] **Condition:** If viewing scheduled → Send reminder 1 hour before
- [ ] **Condition:** If no response → Send alternative properties

#### 8.3 E-commerce Automation Template
- [ ] **Trigger:** Cart abandonment detected
- [ ] **Step 1:** Wait 1 hour → Send cart reminder
- [ ] **Step 2:** Wait 24 hours → Send discount offer
- [ ] **Step 3:** Wait 48 hours → Send final reminder
- [ ] **Condition:** If purchased → Send thank you + review request

#### 8.4 Consulting/Services Automation Template
- [ ] **Trigger:** Inquiry received
- [ ] **Step 1:** Send discovery call booking link
- [ ] **Step 2:** Wait 2 days → Send case studies
- [ ] **Step 3:** Wait 5 days → Follow-up email
- [ ] **Condition:** If call booked → Send preparation email

---

### Phase 9: Enhanced Lead Scoring

- [ ] **Multi-factor Scoring**
  - [ ] Engagement score (opens, clicks, replies)
  - [ ] Fit score (job title, company size, industry)
  - [ ] Timing score (when they engaged)
  - [ ] Combined predictive score

- [ ] **Custom Scoring Rules**
  - [ ] User-defined scoring criteria
  - [ ] Weighted scoring factors
  - [ ] Industry-specific scoring templates

- [ ] **Behavioral Tracking**
  - [ ] Track email opens
  - [ ] Track link clicks
  - [ ] Track website visits
  - [ ] Track social engagement

---

### Phase 10: Multi-Channel Messaging

- [ ] **Email** (Already implemented)
- [ ] **SMS Integration** (FREE - Twilio free tier available)
  - [ ] Add SMS provider setup
  - [ ] Create SMS templates
  - [ ] Send SMS from workflows
- [ ] **WhatsApp Integration** ~~(Requires WhatsApp Business API - PAID)~~ - SKIPPED FOR NOW
- [ ] **In-App Notifications** (FREE)
  - [ ] Push notifications to dashboard
  - [ ] Browser notifications

---

## 💰 PAID Features (SKIPPED - To implement when budget allows)

The following features require paid services and are marked for future implementation:

### ~~LinkedIn Premium Features~~
- ~~LinkedIn Sales Navigator integration~~ (PAID)
- ~~LinkedIn InMail automation~~ (Requires premium)
- ~~Advanced LinkedIn API access~~ (PAID)

### ~~WhatsApp Business API~~
- ~~WhatsApp messaging~~ (Requires Meta Business account + fees)
- ~~WhatsApp chatbot~~ (PAID)

### ~~SMS Notifications~~
- ~~Full SMS automation~~ (Twilio paid tier)
- ~~SMS two-way conversations~~ (PAID)

### ~~Advanced Analytics~~
- ~~Third-party analytics integrations~~ (May require paid plans)

---

## 📋 Remaining Work (Pre-Production)

### Pre-Production Cleanup
- [x] Remove all debug console.log statements from production code
- [x] Remove sensitive data from logs (session cookies, tokens, passwords, user IDs)
- [x] Keep only error-level logging for production (console.error for failures)
- [x] Audit all API routes for debug logging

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

## 🗓️ Implementation Roadmap

### Sprint 1: Workflow Engine Foundation (Week 1-2)
1. Add new database models
2. Create workflow execution engine
3. Build workflow API endpoints
4. Create basic workflow UI

### Sprint 2: Workflow Templates (Week 3-4)
1. Build Gym automation template
2. Build Real Estate template
3. Build E-commerce template
4. Build Consulting template

### Sprint 3: LinkedIn Integration (Week 5-6)
1. LinkedIn OAuth flow
2. Connection import
3. Profile scraping
4. Lead creation from LinkedIn

### Sprint 4: Twitter Integration (Week 7-8)
1. Twitter OAuth flow
2. Hashtag/keyword monitoring
3. Lead generation from tweets
4. Auto-engagement features

### Sprint 5: Facebook/Instagram Integration (Week 9-10)
1. Meta OAuth flow
2. Follower import
3. Comment monitoring
4. Lead creation from engagement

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

## 📁 New Database Schema (Proposed)

### SocialAccount Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| platform | String | linkedin, twitter, facebook, instagram |
| accountId | String | Platform's user ID |
| username | String? | Platform username |
| accessToken | String | Encrypted OAuth access token |
| refreshToken | String? | Encrypted OAuth refresh token |
| tokenExpiry | DateTime? | Token expiration date |
| scopes | String? | JSON array of granted scopes |
| isActive | Boolean | Account is active |
| organizationId | String | FK to Organization |

### Workflow Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| name | String | Workflow name |
| description | String? | Workflow description |
| triggerType | String | new_lead, status_change, time_based, manual |
| triggerConfig | String? | JSON config for trigger |
| isActive | Boolean | Workflow is active |
| organizationId | String | FK to Organization |

### WorkflowStep Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| workflowId | String | FK to Workflow |
| stepOrder | Int | Order of execution |
| actionType | String | send_email, update_status, wait, condition |
| actionConfig | String | JSON config for action |
| conditionType | String? | if, else_if, else |
| conditionConfig | String? | JSON for condition logic |

### WorkflowExecution Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| workflowId | String | FK to Workflow |
| leadId | String | FK to Lead |
| currentStep | Int | Current step number |
| status | String | running, completed, failed, paused |
| startedAt | DateTime | Execution start time |
| completedAt | DateTime? | Execution end time |
| error | String? | Error message if failed |

### CustomerStatus Table
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key (cuid) |
| name | String | Status name |
| color | String | Hex color code |
| order | Int | Display order |
| isDefault | Boolean | Is default status |
| organizationId | String | FK to Organization |

---

*Last updated: July 12, 2026*
