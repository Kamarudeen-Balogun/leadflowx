# LeadFlowX

AI-powered B2B CRM. Capture leads from any source, enrich them automatically, score buying intent, and send personalized outreach.

## What it does

LeadFlowX replaces the manual work of a sales development rep. Leads come in from ads, forms, webhooks, or email. The system enriches each lead with AI research, scores their intent to buy, drafts a personalized cold email, and tracks replies. You review high-intent leads and close deals.

## Architecture

```
External Sources (Forms, Ads, LinkedIn, Chat, Email)
        |
        v
+---------------------------------------------+
|  Make.com Scenarios (Multi-Source)           |
|  1. Lead Capture (webhook, real-time)        |
|  2. Facebook/Instagram Ads                   |
|  3. Google Ads                               |
|  4. LinkedIn Ads                             |
|  5. Chat Widget                              |
|  6. Inbound Email                            |
+----------------------+----------------------+
                       | POST /api/webhooks/lead
                       v
+---------------------------------------------+
|  LeadFlowX (Next.js 16)                      |
|                                              |
|  Source Normalizer -> Field Mapping          |
|  Cross-Source Dedup -> Smart Merge           |
|                                              |
|  Queue System -> AI Pipeline                 |
|    +-- AI-First Enrichment                   |
|    +-- Modal Crawl (fallback)                |
|    +-- Intent Scoring (0-100)                |
|    +-- Outreach Drafting                     |
|                                              |
|  SMTP Email -> Sequences -> Unsubscribe      |
|  Dashboard -> Notifications -> Queue Control |
|  Supabase PostgreSQL (Prisma)                |
+---------------------------------------------+
```

## Features

### Lead management

Leads arrive from 10 source types. Each source maps its fields to a canonical format. When the same lead comes from multiple sources, the system merges them intelligently. Higher-priority sources win on field conflicts. Full duplicates go to a separate table for review.

### AI pipeline

The enrichment step tries AI analysis first. It only crawls the lead's website if the AI needs more context. This keeps Modal crawling costs down. Intent scoring runs 0-100 based on buying signals. Outreach drafting produces personalized cold emails that reference specific company details.

### Email system

Send sequences through Gmail or Outlook. Credentials are encrypted with AES-256-CBC. Choose between automated sending on an interval or manual send. The IMAP listener checks for replies every 5 minutes. AI analyzes reply sentiment and moves leads through the pipeline automatically. Positive replies advance to "Ready for Human." Negative replies cancel the sequence.

### Dashboard

Three KPI cards show total leads, AI enrichment rate, and high-intent prospects. A 14-day chart tracks leads created and enriched. The queue control panel lets you trigger processing manually or enable auto-process. Notifications appear in real time for enrichment, scoring, drafting, and replies.

### Auth and multi-tenancy

Supabase Auth handles signup, login, email confirmation, and password reset. Each user gets their own organization. All data is scoped by organization ID. Row-level security in PostgreSQL prevents cross-tenant data access. A 14-day free trial starts on signup. Three subscription tiers: Free, Monthly ($29), Yearly ($249).

### Security

Rate limiting runs on Upstash Redis. Auth endpoints allow 5 requests per 15 minutes. API endpoints allow 100 per minute. Security headers include HSTS, X-Frame-Options, and XSS protection. Prisma uses parameterized queries. SMTP passwords are encrypted before storage.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| Database | Supabase PostgreSQL via Prisma ORM v6 |
| Auth | Supabase Auth (email confirmation, password reset, OAuth) |
| AI | Any OpenAI-compatible endpoint (AWS Bedrock, proxies) |
| Email sending | Resend (transactional), Nodemailer (SMTP sequences) |
| Rate limiting | Upstash Redis (distributed), in-memory fallback |
| Task queue | BullMQ + Redis (distributed), in-memory fallback |
| Crawling | Modal-hosted Crawl4AI with direct-fetch fallback |
| Automation | Make.com webhook integration |
| Hosting | Vercel (auto-scales, stateless) |

## Setup

```bash
cd leadflowx-app
npm install
cp .env.example .env
```

Fill in `.env` with your credentials:

```
# Supabase (create project at supabase.com)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI provider (any OpenAI-compatible endpoint)
AWS_BASE_URL=https://your-ai-provider.com/v1/chat/completions
AWS_API_KEY=your-api-key
AWS_MODEL=your-model-name

# Upstash Redis (create at upstash.com, free tier available)
UPSTASH_REDIS_REST_URL=https://your-db.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token

# Resend (create at resend.com, verify your domain)
RESEND_API_KEY=re_your_key
RESEND_FROM_EMAIL=noreply@yourdomain.com

# Encryption and API security (generate with: openssl rand -hex 32)
ENCRYPTION_KEY=your-32-char-key
API_SECRET=your-api-secret
NEXT_PUBLIC_API_SECRET=your-api-secret

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Run the database migration and start the dev server:

```bash
npx prisma db push
npm run dev
```

Open http://localhost:3000.

## Email configuration

Two email systems work together:

**Supabase Auth** sends confirmation codes and password reset links. This works immediately after you create a Supabase project. No domain verification needed. Emails come from `noreply@your-project.supabase.co`.

**Resend** sends welcome emails and app notifications. You need to verify a domain at resend.com. Add the SPF, DKIM, and DMARC records they provide. Once verified, emails come from `noreply@yourdomain.com`. Free tier: 3,000 emails per month.

You do not need a separate email account for either service. Both handle the sending infrastructure.

## API endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/webhooks/lead` | POST | Create lead from external source |
| `/api/leads` | GET, POST | List and create leads |
| `/api/leads/[id]` | GET, PUT, DELETE | Lead CRUD |
| `/api/leads/[id]/sequence` | GET, POST, PUT, DELETE | Email sequence management |
| `/api/leads/[id]/replies` | GET | Get email replies |
| `/api/leads/[id]/close` | POST | Close lead as won/lost |
| `/api/agents/run` | POST | Run AI agent |
| `/api/agents/config` | GET, PUT | Agent configuration |
| `/api/queue` | GET, POST | Queue status and processing |
| `/api/notifications` | GET, POST, PUT, DELETE | Notification management |
| `/api/email-accounts` | CRUD | SMTP account management |
| `/api/email-accounts/imap-detect` | POST | Auto-detect IMAP settings |
| `/api/telegram` | GET, POST | Telegram notification management |
| `/api/telegram/config` | GET | Get bot handle |
| `/api/telegram/webhook` | POST | Telegram bot webhook |
| `/api/settings` | GET, PUT | App settings |
| `/api/auth/onboard` | POST | Create org + user on signup |
| `/api/unsubscribe` | GET, POST | Unsubscribe handling |

## Lead sources

| Source | Priority |
|---|---|
| WEB_FORM | 10 |
| API | 10 |
| MAKE_COM | 8 |
| FACEBOOK_ADS | 7 |
| INSTAGRAM_ADS | 7 |
| GOOGLE_ADS | 7 |
| LINKEDIN_ADS | 7 |
| CHAT_WIDGET | 5 |
| LINKEDIN_ORGANIC | 5 |
| EMAIL_INBOUND | 3 |

Higher priority sources win when merging leads from multiple sources.

## Subscription tiers

| Feature | Free Trial | Monthly | Yearly |
|---|---|---|---|
| Price | $0 (14 days) | $29/mo | $249/yr |
| Leads/month | 50 | 500 | Unlimited |
| Email accounts | 1 | 3 | 10 |
| Sub-accounts | 0 | 3 | 10 |
| AI processing | Standard | Priority | Priority |
| Analytics | Basic | Advanced | Advanced |
| API access | No | No | Yes |

## Testing

```bash
# Webhook tests
npx tsx scripts/test-webhook.ts make      # Test Make.com webhook
npx tsx scripts/test-webhook.ts local     # Test all sources locally
npx tsx scripts/test-webhook.ts merge     # Test cross-source merging

# SMTP test
npx tsx test-smtp.ts your-email@example.com

# Visual regression tests (requires Playwright)
npx playwright test

# Screenshot capture
npx tsx scripts/capture-screenshots.ts
```

## CI/CD

GitHub Actions run on every push:

- **Build** -- Type check and build verification
- **Supabase migrations** -- Auto-pushes migration files to Supabase
- **Deploy** -- Vercel handles deployment automatically

## Project structure

```
leadflowx-app/
  src/
    app/                    # Next.js pages and API routes
      api/                  # 22 API endpoints
      auth/                 # Login, signup, verify, reset password
      dashboard/            # KPI dashboard
      pipeline/             # Kanban board
      agents/               # AI agent management
      leads/[id]/           # Lead detail view
      settings/             # Settings and subscription
    components/
      layout/               # Sidebar, TopNav, AppChrome
      ui/                   # Reusable components
    lib/
      auth.ts               # Auth context helper
      rate-limit.ts         # Upstash Redis rate limiter
      distributed-queue.ts  # BullMQ task queue
      email-service.ts      # Resend email templates
      prisma.ts             # Database client
  supabase/
    migrations/             # Database migrations
  prisma/
    schema.prisma           # Database schema
```

## License

Private. IBM AI Builders Challenge submission.
