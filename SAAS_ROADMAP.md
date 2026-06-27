# LeadFlowX SaaS Transformation

> **Goal:** Transform from single-user app to production-grade multi-tenant SaaS
> **Hosting:** Vercel (free tier) + Supabase (free tier)
> **Payments:** Stripe

---

## Phase 1: Foundation — Auth & Multi-Tenancy

### 1.1 Database Migration to Supabase
- [ ] Create Supabase project (free tier)
- [ ] Migrate Prisma schema to PostgreSQL-compatible format
- [ ] Add `organization_id` to all tenant-scoped tables (Lead, Event, AgentAction, EmailAccount, EmailSequence, Notification, etc.)
- [ ] Create Organization model with plan/tier/subscription fields
- [ ] Write migration script from SQLite → Supabase
- [ ] Update DATABASE_URL to Supabase connection string

### 1.2 Authentication System
- [ ] Install `@supabase/supabase-js` and `@supabase/auth-helpers-nextjs`
- [ ] Create `/auth/login` page (email/password)
- [ ] Create `/auth/signup` page (name, email, password, company)
- [ ] Create `/auth/forgot-password` and reset flow
- [ ] Add protected route middleware — redirect unauthenticated users
- [ ] Add session management (JWT tokens via Supabase)
- [ ] Update Sidebar to show logged-in user name

### 1.3 Tenant Isolation (Row-Level Security)
- [ ] Create Supabase RLS policies — every query filtered by `auth.uid()` → `organization_id`
- [ ] Update all API routes to scope queries by current user's org
- [ ] Add org-scoped webhook URLs (`/api/webhooks/lead?org_id=xxx`)
- [ ] Test isolation: User A cannot see User B's leads

### 1.4 Per-User Webhook Documentation
- [ ] Add webhook URL display in Settings page
- [ ] Show expected payload format (JSON schema example)
- [ ] Stylish collapsible panel for webhook docs (not text-heavy)
- [ ] Add "Copy webhook URL" button with feedback

---

## Phase 2: Subscription & Billing

### 2.1 Stripe Integration
- [ ] Create Stripe account + products (Free Trial, Monthly, Yearly)
- [ ] Install `stripe` npm package
- [ ] Create `/api/stripe/webhook` endpoint (verify signatures)
- [ ] Create `/api/stripe/checkout` endpoint (create checkout session)
- [ ] Create `/api/stripe/portal` endpoint (manage subscription)
- [ ] Add Stripe webhook handler to update subscription status in DB

### 2.2 Subscription UI
- [ ] Create `/pricing` page (3 tiers with feature comparison)
- [ ] Add subscription status badge in Settings
- [ ] Add upgrade/downgrade flow
- [ ] Add payment history/receipts view
- [ ] Handle expired subscription (grace period → read-only → suspended)

### 2.3 Tier-Based Feature Limits
- [ ] Free (3-day trial): 50 leads/month, 1 email account, no sub-accounts
- [ ] Monthly ($29/mo): 500 leads/month, 3 email accounts, 3 sub-accounts
- [ ] Yearly ($249/yr): Unlimited leads, 10 email accounts, 10 sub-accounts
- [ ] Enforce limits at API level (return 402 Payment Required when exceeded)
- [ ] Show usage progress bars in dashboard

### 2.4 Sub-Account System
- [ ] Create User model (linked to Organization)
- [ ] Add roles: Owner, Admin, Viewer
- [ ] Create `/settings/team` page (invite, manage, remove sub-users)
- [ ] Sub-user login via email invite link
- [ ] Permission-based UI hiding (Viewer can't delete leads, etc.)

---

## Phase 3: Production Readiness

### 3.1 API Hardening
- [ ] Add Zod validation to ALL API endpoints
- [ ] Add rate limiting middleware (100 req/min per API key)
- [ ] Add request logging (pino logger)
- [ ] Add API key rotation (regenerate without breaking integrations)

### 3.2 Security Audit (Anti-Naked Shipping)
- [ ] Environment & Secrets — no NEXT_PUBLIC_ on sensitive vars
- [ ] Database RLS — all tables require org_id match
- [ ] Validation — Zod on every endpoint, no frontend-only validation
- [ ] Infrastructure — Cloudflare Turnstile on auth forms, rate limiting on APIs
- [ ] Auth hardening — login attempt limits, email verification, duplicate prevention
- [ ] Error sanitization — no stack traces or SQL errors in responses
- [ ] OWASP — security headers, parameterized queries, XSS prevention

### 3.3 Testing
- [ ] Unit tests for AI agents (mock AI calls)
- [ ] Integration tests for API endpoints (auth, webhooks, subscriptions)
- [ ] E2E tests for key flows (signup → create lead → receive reply)
- [ ] Load test queue processor (100 concurrent leads)

### 3.4 Documentation
- [ ] API documentation (OpenAPI/Swagger generated from Zod schemas)
- [ ] User manual (getting started, webhook integration guide)
- [ ] Deployment guide (Vercel + Supabase setup)
- [ ] Landing page (features, pricing, testimonials)

---

## Phase 4: Post-MVP (Deferred)

### 4.1 Website Builder Feature
- [ ] AI-powered form/landing page generator
- [ ] Form builder with webhook integration
- [ ] Custom domain support
- [ ] Template marketplace

### 4.2 Advanced Features
- [ ] Advanced analytics dashboard
- [ ] Calendar integration (Calendly-like scheduling)
- [ ] Slack/Teams notifications
- [ ] CRM integrations (Salesforce, HubSpot)
- [ ] LinkedIn automation
- [ ] Call tracking

---

## Current Status

| Area | Status |
|------|--------|
| Auth | ❌ Not started |
| Multi-tenancy | ❌ Not started |
| Subscriptions | ❌ Not started |
| Security | ❌ Not started |
| Testing |  Not started |
| Docs | ❌ Not started |

---

*Created: June 27, 2026*
