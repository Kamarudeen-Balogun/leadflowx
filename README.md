# LeadFlowX App

Autonomous AI-powered B2B CRM — Next.js 16 application with Supabase Auth.

## Features

### Authentication & Authorization
- **Supabase Auth Integration** — Secure authentication with Supabase
- **Email/Password Sign Up** — Full registration flow with email verification
- **Google OAuth** — One-click sign in/sign up with Google
- **Email Verification** — 6-digit code verification for new accounts
- **Password Reset** — Secure password reset flow with verification codes
- **Session Management** — Persistent sessions with secure cookie handling
- **Animated Loading States** — Professional loading overlays during authentication

### Lead Management
- **Multi-Source Ingestion** — 15+ source types with automatic field normalization
- **Cross-Source Deduplication** — Smart merge when same lead comes from multiple sources
- **Duplicate Detection** — Full duplicates rejected and shown in pipeline with review modal
- **Lead Editing** — Edit all fields including company size, revenue, industry, bio, notes, interests
- **Kanban Pipeline** — 5 stages: Inbound → AI Qualifying → High Intent → Ready for Human → Closed
- **Lead Tags** — Custom tagging system for lead organization
- **Lead Activities** — Activity timeline for each lead

### AI Pipeline
- **AI-First Enrichment** — Tries AI analysis first, only crawls if needed (saves costs)
- **Modal Web Crawling** — Crawl4AI with health checks, single-attempt, immediate fallback
- **Intent Scoring** — Evidence-based scoring (0-100) using AI analysis
- **Outreach Drafting** — Hyper-personalized cold emails
- **Processing Queue** — Priority-based, auto-process toggle, single-threaded, retry logic

### Email System
- **SMTP Email** — Send sequences via Gmail/Outlook with AES-256 encrypted credentials
- **Manual/Automated Modes** — Auto-send on interval or manually click Send
- **Interval Editing** — Inline editor for sequence intervals (minutes/hours/days)
- **Email Tracking** — Unique tracking IDs on every email for reply matching
- **IMAP Reply Listener** — Automatically checks inbox every 5 minutes for replies
- **Sentiment Analysis** — AI analyzes reply sentiment automatically
- **Response Viewer** — Popup shows all replies with AI analysis
- **Unsubscribe Compliance** — One-click unsubscribe with notification tracking
- **Email Automation** — Automated email campaigns with cron-based scheduling

### Workflow Engine
- **Visual Workflow Builder** — Create automation workflows with conditions
- **Trigger Types** — new_lead, status_change, time_based, manual, tag_added
- **Action Types** — send_email, update_status, wait, condition, add_tag, notify, web_request
- **Workflow Templates** — Pre-built templates for common use cases
- **Execution Logging** — Full audit trail of workflow executions

### Dashboard & Monitoring
- **Real-Time KPIs** — Total leads, enrichment rate, high-intent prospects with trends
- **Target Tracking** — User-configurable KPI targets with progress bars
- **Leads Over Time Chart** — 14-day view of leads created and AI enriched
- **Queue Control** — Manual processing trigger, auto-process toggle, status monitoring
- **Notifications** — Real-time alerts with unread count badge

### UI/UX
- **Light/Dark Mode** — Toggle in Settings, persists per user
- **Skeleton Loading** — Lightweight shimmer animations while data loads
- **Search** — Search leads by name, email, or company with dropdown results
- **Copy to Clipboard** — Working copy buttons with checkmark feedback
- **Silent Refresh** — Adding leads doesn't reload the page
- **Last Memory** — Form data and scroll position persist across refreshes
- **Toast Notifications** — Clean feedback for all user actions
- **Glass Morphism Design** — Modern glass-card design system
- **Responsive Layout** — Mobile-friendly sidebar and navigation

### Security
- **Supabase Row Level Security** — Database-level access control
- **API Key Authentication** — All API routes protected (except public webhooks)
- **Encrypted Credentials** — SMTP passwords encrypted with AES-256-CBC
- **Password Masking** — API responses never expose plaintext passwords
- **Email Reply Security** — Only accepts replies with valid tracking IDs

## Setup

```bash
npm install
cp .env.example .env
npx prisma db push
npm run dev
```

Open http://localhost:3000. Use ngrok for Make.com webhook testing.

## Project Structure

```
src/
├── app/
│   ├── auth/                Authentication pages
│   │   ├── login/           Login page with Google OAuth
│   │   ├── signup/          Signup page with Google OAuth
│   │   ├── callback/        OAuth callback handler
│   │   ├── verify-code/     Email verification page
│   │   ├── forgot-password/ Password reset request
│   │   ├── reset-password/  Password reset form
│   │   └── welcome/         Welcome page for new users
│   ├── dashboard/           KPIs, chart, queue control
│   ├── pipeline/            5-stage Kanban board with duplicate review modal
│   ├── leads/[id]/          Lead detail, sequences, replies, close, delete
│   ├── agents/              Agent management (toggle, auto-run)
│   ├── email-setup/         SMTP account management
│   ├── settings/            Workspace config, KPI targets, notifications
│   ├── workflows/           Workflow builder and management
│   ── api/
│       ├── auth/            Authentication endpoints
│       │   ├── onboard/     New user onboarding
│       │   ├── set-session/ Session cookie management
│       │   ├── check-user/  Check if user exists
│       │   ├── forgot-password/ Password reset
│       │   ├── verify-code/ Email verification
│       │   └── send-verification/ Send verification codes
│       ├── leads/           CRUD + close + sequence + replies
│       ├── agents/          Pipeline, enrich, score, draft, config, run
│       ├── queue/           Queue status, process, toggle
│       ├── notifications/   Dashboard notifications
│       ├── unsubscribe/     Unsubscribe handling
│       ├── email-accounts/  SMTP account CRUD + test
│       ├── email-webhook/   Receive email replies
│       ├── sentiment/       AI sentiment analysis
│       ├── sequences/       Sequence processor
│       ├── cron/            Cron job endpoints
│       │   └── send-segment-emails/ Automated email campaigns
│       └── duplicates/      API for duplicate management
│       ├── settings/        App settings
│       ├── sources/         List available lead sources
│       └── webhooks/        Lead ingestion
── components/
│   ├── layout/              Sidebar, TopNav
│   └── ui/                  GlassCard, Button, StatusBadge, QueueControl,
│                            NotificationPanel, ResponseViewer, ShimmerCard,
│                            ConfirmModal, Toast, Toggle, ToastContainer
├── hooks/
│   ├── useLoading.ts        Consistent loading state management
│   └── useLastMemory.ts     Form and scroll position persistence
└── lib/
    ├── prisma.ts            Prisma client
    ├── supabase/            Supabase client configuration
    │   ├── client.ts        Browser client
    │   └── server.ts        Server client
    ├── ai-agent.ts          AI service (enrich, score, draft)
    ├── crawler.ts           Web crawler with health check + fallback
    ├── email-service.ts     Email sending service
    ├── email-sender.ts      Nodemailer SMTP with tracking IDs
    ├── email-listener.ts    IMAP reply listener (background)
    ├── email-templates.ts   3-email sequence generator
    ├── queue-processor.ts   Background queue processing
    ├── sequence-processor.ts Sequence email sender
    ├── background-tasks.ts  Background task scheduler
    ├── make-webhooks.ts     Make.com webhook client
    ├── source-normalizer.ts Multi-source field normalization
    ├── encryption.ts        AES-256 encryption
    ├── verification.ts      Verification code management
    ├── user-segmentation.ts User segmentation for email campaigns
    └── mock-data.ts         Sample data generator

prisma/
├── schema.prisma            Full data model (Lead, Organization, Campaign,
│                            Event, AgentAction, EmailSequence, SequenceEmail,
│                            EmailReply, EmailAccount, Notification, Workflow,
│                            VerificationCode, LeadTag, LeadActivity, etc.)
├── prisma.config.ts         Prisma configuration
└── seed.ts                  Sample data

supabase/
├── migrations/              Database migrations
│   └── 050_email_automation_cron.sql Email automation cron job
├── functions/               Edge functions
└── config.toml              Supabase configuration

scripts/
├── setup-make-scenarios.ts  Make.com scenario setup
├── reset-database.ts        Database reset utility
├── check-db.ts              Database status checker
├── debug-smtp.ts            SMTP debugging utility
├── test-webhook.ts          Make.com webhook test
└── test-local-sources.ts    Local source format tests

docs/
├── MAKE_COM_WORKFLOW_GUIDE.md   Scenario architecture
├── MAKE_COM_SETUP_GUIDE.md      Setup and testing guide
├── SMTP_AND_CRAWLER_SETUP.md    SMTP and crawler configuration
├── WEB_CRAWLING_RESEARCH.md     Web crawling research
├── WEBHOOK_FIELDS.md            Webhook field documentation
├── EMAIL_AUTH_RESEARCH.md       Email authentication research
└── EMAIL_SETUP_GUIDE.md         Email setup guide

.github/workflows/
├── ci.yml                    Main CI pipeline (build, deploy Modal)
└── schema-migration.yml      Auto schema migrations on push
```

## Commands

```bash
npm run dev          # Dev server
npm run build        # Production build
npm run db:seed      # Seed with sample data
npm run db:studio    # Prisma Studio
```

## Testing

```bash
# Test Make.com webhook
npx tsx scripts/test-webhook.ts

# Test local source formats
npx tsx scripts/test-local-sources.ts

# Test SMTP email sending
npx tsx test-smtp.ts your-email@example.com

# Reset database
npx tsx scripts/reset-database.ts --yes
```

## Environment Variables

See `.env.example` for all available variables.

Key variables:
- `DATABASE_URL` — PostgreSQL database connection (Supabase pooler)
- `DIRECT_URL` — Direct database connection for migrations
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anonymous key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-side only)
- `AWS_BASE_URL`, `AWS_API_KEY`, `AWS_MODEL` — AI provider configuration
- `ENCRYPTION_KEY` — AES-256 key for password encryption (min 32 chars)
- `API_SECRET` — API authentication key
- `NEXT_PUBLIC_APP_URL` — Public URL for webhooks
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — Email SMTP configuration
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth credentials

## Database

The application uses PostgreSQL via Supabase with Prisma ORM.

### Migrations

```bash
# Push schema changes to database
npx prisma db push

# Create a new migration
npx prisma migrate dev --name description

# View database in Prisma Studio
npx prisma studio
```

### Supabase Migrations

```bash
# List migrations
cd supabase && npx supabase migration list

# Create new migration
cd supabase && npx supabase migration new name
```

## License

Private. IBM AI Builders Challenge submission.
