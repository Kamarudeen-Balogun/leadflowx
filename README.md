# LeadFlowX App

Autonomous AI-powered B2B CRM — Next.js 16 application.

## Features

### Lead Management
- **Multi-Source Ingestion** — 10 source types with automatic field normalization
- **Cross-Source Deduplication** — Smart merge when same lead comes from multiple sources
- **Duplicate Detection** — Full duplicates rejected and shown in pipeline with review modal
- **Lead Editing** — Edit all fields including company size, revenue, industry, bio, notes, interests
- **Kanban Pipeline** — 4 stages: Inbound → AI Qualifying → High Intent → Ready for Human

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

### Security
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
│   ├── dashboard/          KPIs, chart, queue control
│   ├── pipeline/           4-stage Kanban board with duplicate review modal
│   ├── leads/[id]/         Lead detail, sequences, replies, close, delete
│   ├── agents/             Agent management (toggle, auto-run)
│   ├── email-setup/        SMTP account management
│   ├── settings/           Workspace config, KPI targets, notifications
│   ── api/
│       ├── leads/          CRUD + close + sequence + replies
│       ├── agents/         Pipeline, enrich, score, draft, config, run
│       ├── queue/          Queue status, process, toggle
│       ├── notifications/  Dashboard notifications
│       ├── unsubscribe/    Unsubscribe handling
│       ├── email-accounts/ SMTP account CRUD + test
│       ├── email-webhook/  Receive email replies
│       ├── sentiment/      AI sentiment analysis
│       ├── sequences/      Sequence processor
│       └── duplicates/     API for duplicate management (used by pipeline modal)
│       ├── settings/       App settings
│       ├── sources/        List available lead sources
│       └── webhooks/       Lead ingestion
── components/
│   ├── layout/             Sidebar, TopNav
│   └── ui/                 GlassCard, Button, StatusBadge, QueueControl,
│                           NotificationPanel, ResponseViewer, ShimmerCard,
│                           ConfirmModal, Toast, Toggle
├── hooks/
│   ├── useLoading.ts       Consistent loading state management
│   └── useLastMemory.ts    Form and scroll position persistence
└── lib/
    ├── prisma.ts           Prisma client
    ├── ai-agent.ts         AI service (enrich, score, draft)
    ├── crawler.ts          Web crawler with health check + fallback
    ├── email-sender.ts     Nodemailer SMTP with tracking IDs
    ├── email-listener.ts   IMAP reply listener (background)
    ├── email-templates.ts  3-email sequence generator
    ├── queue-processor.ts  Background queue processing
    ├── sequence-processor.ts  Sequence email sender
    ├── background-tasks.ts  Background task scheduler
    ├── make-webhooks.ts    Make.com webhook client
    ├── source-normalizer.ts  Multi-source field normalization
    ├── encryption.ts       AES-256 encryption
    └── mock-data.ts        Sample data generator

prisma/
├── schema.prisma           Full data model (Lead, Organization, Campaign,
│                           Event, AgentAction, EmailSequence, SequenceEmail,
│                           EmailReply, EmailAccount, Notification, etc.)
└── seed.ts                 Sample data

scripts/
├── setup-make-scenarios.ts  Make.com scenario setup
├── reset-database.ts        Database reset utility
├── check-db.ts              Database status checker
├── debug-smtp.ts            SMTP debugging utility
├── test-webhook.ts          Make.com webhook test
└── test-local-sources.ts    Local source format tests

docs/
── MAKE_COM_WORKFLOW_GUIDE.md   Scenario architecture
├── MAKE_COM_SETUP_GUIDE.md      Setup and testing guide
├── SMTP_AND_CRAWLER_SETUP.md    SMTP and crawler configuration
── WEB_CRAWLING_RESEARCH.md     Web crawling research
├── WEBHOOK_FIELDS.md            Webhook field documentation
└── EMAIL_AUTH_RESEARCH.md       Email authentication research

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
- `DATABASE_URL` — Database connection (SQLite for dev, PostgreSQL for prod)
- `AWS_BASE_URL`, `AWS_API_KEY`, `AWS_MODEL` — AI provider configuration
- `ENCRYPTION_KEY` — AES-256 key for password encryption (min 32 chars)
- `API_SECRET` — API authentication key
- `NEXT_PUBLIC_APP_URL` — Public URL for webhooks

## License

Private. IBM AI Builders Challenge submission.
