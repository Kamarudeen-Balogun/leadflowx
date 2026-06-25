# LeadFlowX

B2B CRM with built-in AI agents that ingest, enrich, score, and route leads. Built for the IBM AI Builders Challenge.

Sales teams spend hours researching prospects instead of selling. LeadFlowX puts AI agents directly into the data layer. When a lead enters the system, agents automatically build a context profile, assign an intent score, and draft personalized outreach. Humans only touch leads that are ready to close.

## What it does

- Captures leads from web forms, campaigns, LinkedIn, referrals, webhooks, and Make.com
- AI agents analyze each lead and build a context profile
- Assigns an intent score (0 to 100) and moves leads through the pipeline
- Drafts personalized outreach emails for high-intent leads
- SDRs review and send with one click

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
│   ├── pipeline/           4-stage Kanban board
│   ├── leads/[id]/         Lead detail (CRM data + AI intelligence)
│   ├── agents/             Agent management (toggle, metrics)
│   ├── settings/           Workspace config
│   └── api/
│       ├── leads/          GET/POST /api/leads, GET/PUT /api/leads/[id]
│       ├── agents/         POST /api/agents/enrich, /score, /draft
│       └── webhooks/       POST /api/webhooks/lead
├── components/
│   ├── layout/             Sidebar, TopNav
│   └── ui/                 GlassCard, Button, StatusBadge, Toggle, Toast
└── lib/
    ├── prisma.ts           Prisma client singleton
    ├── ai-agent.ts         AI agent service (enrich, score, draft)
    └── mock-data.ts        Frontend mock data

prisma/
├── schema.prisma           Lead, Organization, Event, AgentAction, Campaign
└── seed.ts                 17 leads, 4 orgs

docs/
└── MAKE_COM_WORKFLOW_GUIDE.md   Make.com automation setup
```

## Setup

```bash
npm install

cp .env.example .env
# Add your AI provider credentials to .env

npx prisma generate
npx prisma db push
npm run db:seed

npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite for dev, PostgreSQL for prod |
| `AWS_MODEL` | AI model name |
| `AWS_API_KEY` | AI provider API key |
| `AWS_BASE_URL` | Chat completions endpoint |
| `MAKE_WEBHOOK_SECRET` | Verifies Make.com webhooks |

## Commands

```bash
npm run dev          # Dev server
npm run build        # Production build
npm run db:seed      # Re-seed database
npm run db:studio    # Prisma Studio (database browser)
```

## Lead sources

Each lead carries a source tag so you can track and test each channel:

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

## Automation

The full Make.com setup is in [docs/MAKE_COM_WORKFLOW_GUIDE.md](docs/MAKE_COM_WORKFLOW_GUIDE.md). Five scenarios cover the complete pipeline:

1. Lead capture from forms, ads, email, and webhooks
2. AI enrichment via `/api/agents/enrich`
3. Intent scoring via `/api/agents/score`
4. Outreach drafting via `/api/agents/draft`
5. Team notifications (Slack, email, SMS)

The guide includes exact Make.com module configs, curl test commands for each endpoint, and ngrok setup for local testing.

## CI/CD

GitHub Actions pipeline in `.github/workflows/ci.yml` runs type checking and build verification on every push and pull request to `main`.

## License

Private. IBM AI Builders Challenge submission.
