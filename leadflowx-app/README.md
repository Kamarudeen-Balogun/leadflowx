# LeadFlowX App

Autonomous AI-powered B2B CRM — Next.js 16 application.

## Features

- **AI Pipeline** — Enrich (web crawl + AI) → Score (intent 0-100) → Draft (personalized outreach)
- **Processing Queue** — Priority-based, auto-process toggle, 3 concurrent, retry logic
- **SMTP Email** — Sequences via Gmail/Outlook, encrypted credentials, unsubscribe compliance
- **Dashboard** — KPIs, interactive chart, queue control, notifications
- **Lead Management** — CRUD, close (won/lost), delete, duplicate detection
- **Kanban Pipeline** — 4 stages: Inbound → AI Qualifying → High Intent → Ready for Human
- **Make.com Integration** — Two scenarios: Lead Capture (webhook) + Lead Prospector (scheduled)

## Setup

```bash
npm install
cp .env.example .env
npx prisma db push
npm run dev
```

## Project Structure

```
src/
├── app/
│   ├── dashboard/          KPIs, chart, queue control, actions table
│   ├── pipeline/           4-stage Kanban board
│   ├── leads/[id]/         Lead detail, sequences, close, delete
│   ├── agents/             Agent management (toggle, auto-run)
│   ├── duplicates/         Caught duplicate leads
│   ├── email-setup/        SMTP account management
│   ├── settings/           Workspace config
│   └── api/
│       ├── leads/          CRUD + close + sequence
│       ├── agents/         Pipeline, enrich, score, draft, config, run
│       ├── queue/          Queue status, process, toggle
│       ├── notifications/  Dashboard notifications
│       ├── unsubscribe/    Unsubscribe handling
│       ├── email-accounts/ SMTP account CRUD + test
│       ├── sequences/      Sequence processor
│       ├── duplicates/     List and clear
│       ├── settings/       App settings
│       └── webhooks/       Lead ingestion
├── components/
│   ├── layout/             Sidebar, TopNav
│   └── ui/                 GlassCard, Button, StatusBadge, QueueControl, NotificationPanel
└── lib/
    ├── prisma.ts           Prisma client
    ├── ai-agent.ts         AI service (enrich, score, draft) with retries
    ├── crawler.ts          Web crawler with retry + fallback
    ├── email-sender.ts     Nodemailer SMTP sending
    ├── email-templates.ts  3-email sequence generator
    ├── queue-processor.ts  Background queue processing
    ├── sequence-processor.ts  Sequence email sender
    ├── make-webhooks.ts    Make.com webhook client
    └── encryption.ts       AES-256 encryption

prisma/
├── schema.prisma           Full data model
└── seed.ts                 Sample data

docs/
├── MAKE_COM_WORKFLOW_GUIDE.md   Scenario architecture
└── MAKE_COM_SETUP_GUIDE.md      Setup and testing guide
```

## Commands

```bash
npm run dev          # Dev server
npm run build        # Production build
npm run db:seed      # Seed with sample data
npm run db:studio    # Prisma Studio
```

## License

Private. IBM AI Builders Challenge submission.
