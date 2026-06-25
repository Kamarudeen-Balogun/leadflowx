# LeadFlowX

Autonomous AI-powered B2B CRM that captures, enriches, scores, and closes leads. Built for the IBM AI Builders Challenge.

LeadFlowX replaces manual CRM work with AI agents. Leads enter from any source, get enriched with context, scored for intent, and routed through a pipeline. High-intent leads get AI-drafted outreach emails. SDRs only touch leads that are ready to close.

## Features

- **Lead capture** from web forms, campaigns, LinkedIn, referrals, webhooks, and Make.com
- **Duplicate detection** catches matching leads and stores them separately for review
- **AI enrichment** builds context profiles from lead data
- **Intent scoring** (0-100) auto-routes leads through the pipeline
- **3-email outreach sequences** with AI-generated personalized messages, configurable intervals (minutes/hours/days), and 5 template styles
- **Email account management** connect multiple SMTP accounts and choose per sequence
- **Close leads** as won (with earnings tracking) or lost
- **Delete leads** with two-step confirmation
- **Real-time dashboard** with KPIs, interactive chart, and recent actions
- **Kanban pipeline** with 4 stages + closed won/lost
- **AI agent management** with toggle, auto-run, and manual trigger

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| Database | SQLite (dev), PostgreSQL (prod) via Prisma ORM |
| AI | Any OpenAI-compatible endpoint (AWS Bedrock, proxies, etc.) |
| Automation | Make.com scenarios |
| UI | Dark glassmorphism, Inter font, Material Symbols |

## Project structure

```
src/
├── app/
│   ├── dashboard/          KPI cards, interactive chart, actions table
│   ├── pipeline/           4-stage Kanban board + closed stages
│   ├── leads/[id]/         Lead detail with close, delete, email sequences
│   ├── agents/             Agent management (toggle, auto-run, metrics)
│   ├── duplicates/         Caught duplicate leads with delete
│   ├── email-setup/        Email accounts, sender profiles, template styles
│   ├── settings/           Workspace config (persists to database)
│   └── api/
│       ├── leads/          CRUD + close + sequence management
│       ├── agents/         Config, run, enrich, score, draft
│       ├── email-accounts/ Connect/manage SMTP accounts
│       ├── duplicates/     List and clear duplicates
│       ├── settings/       Persist app settings
│       └── webhooks/       POST /api/webhooks/lead
├── components/
│   ├── layout/             Sidebar, TopNav
│   ── ui/                 GlassCard, Button, StatusBadge, Toggle, Toast, ConfirmModal
└── lib/
    ├── prisma.ts           Prisma client singleton
    ├── ai-agent.ts         AI service (enrich, score, draft, callAI)
    ├── email-templates.ts  3-email sequence generator
    └── email-styles.ts     5 template styles with HTML rendering

prisma/
├── schema.prisma           Lead, Organization, Event, AgentAction, Campaign,
│                           EmailSequence, SequenceEmail, EmailAccount,
│                           AgentConfig, AppSettings, DuplicateLead
└── seed.ts                 Sample data seeder

docs/
├── MAKE_COM_WORKFLOW_GUIDE.md   Make.com automation setup
└── WEBHOOK_FIELDS.md            Webhook field documentation
```

## Setup

```bash
npm install

cp .env.example .env
# Add your AI provider credentials to .env

npx prisma generate
npx prisma db push

npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite for dev (`file:./dev.db`), PostgreSQL for prod |
| `AWS_MODEL` | AI model name |
| `AWS_API_KEY` | AI provider API key |
| `AWS_BASE_URL` | Chat completions endpoint (any OpenAI-compatible API) |

## Commands

```bash
npm run dev          # Dev server
npm run build        # Production build
npm run db:seed      # Seed with sample data
npm run db:studio    # Prisma Studio (database browser)
npx tsx test-webhook.ts   # Send test leads to Make.com
```

## Webhook

Send leads to `POST /api/webhooks/lead`:

```json
{
  "name": "John Doe",
  "email": "john@company.com",
  "company": "Acme Corp",
  "source": "WEB_FORM"
}
```

Only `name` and `email` are required. Full field documentation in [docs/WEBHOOK_FIELDS.md](docs/WEBHOOK_FIELDS.md).

## Lead sources

| Source | Where it comes from |
|---|---|
| `WEB_FORM` | Website contact or demo form |
| `CAMPAIGN` | Email or marketing campaign |
| `LINKEDIN` | LinkedIn ads or organic |
| `REFERRAL` | Existing customer referral |
| `CONFERENCE` | Trade show or event |
| `COLD_OUTREACH` | Outbound prospecting |
| `WEBHOOK` | Generic webhook |
| `MAKE_COM` | Make.com scenario |
| `API` | Direct API call |

## AI Agents

Three agents process leads automatically:

| Agent | What it does | Trigger |
|---|---|---|
| Web Scraper | Enriches leads with context and signals | Lead enters AI Qualifying |
| Intent Scorer | Scores 0-100, moves high-intent forward | Lead has context summary |
| Outreach Drafter | Drafts personalized email | Lead scores 80+ |

Enable "Auto Run" on any agent to process leads automatically as they enter each stage. Or click "Run Now" to manually trigger.

## Email Sequences

Create 3-email outreach sequences on any lead:

1. Pick a template style (Professional, Minimal, Bold, Elegant, Friendly)
2. Set interval (minutes, hours, or days between emails)
3. Choose email account to send from
4. AI generates personalized messages based on lead context
5. Preview and edit each email before activating
6. Send manually or let the sequence run

Full Make.com setup in [docs/MAKE_COM_WORKFLOW_GUIDE.md](docs/MAKE_COM_WORKFLOW_GUIDE.md).

## CI/CD

GitHub Actions in `.github/workflows/ci.yml` runs type checking and build verification on every push and PR to `main`.

## License

Private. IBM AI Builders Challenge submission.
