# LeadFlowX

Autonomous AI-powered B2B CRM that captures, enriches, scores, and drafts outreach for leads — fully automated.

## Architecture

```
External Sources (Forms, Ads, LinkedIn, Socials)
        │
        ▼
┌─────────────────────────────────────────────┐
│  Make.com Scenarios                          │
│  1. Lead Capture (webhook, real-time)        │
│  2. Lead Prospector (scheduled, backup)      │
└──────────────────┬──────────────────────────┘
                   │ POST /api/webhooks/lead
                   ▼
┌─────────────────────────────────────────────┐
│  LeadFlowX (Next.js 16)                      │
│                                              │
│  Queue System → AI Pipeline                  │
│    ├── Enrich (web crawl + AI analysis)      │
│    ├── Score (intent 0-100)                  │
│    └── Draft (personalized outreach)         │
│                                              │
│  SMTP Email → Sequences → Unsubscribe        │
│  Dashboard → Notifications → Queue Control   │
│  SQLite / PostgreSQL (Prisma)                │
└─────────────────────────────────────────────┘
```

## Key Features

- **AI Enrichment** — Crawls company websites (Modal Crawl4AI with direct-fetch fallback), extracts tech stack, hiring signals, products, then generates deep intelligence profiles
- **Intent Scoring** — Evidence-based scoring (0-100) using AI analysis of lead data, website content, and buying signals
- **Outreach Drafting** — Hyper-personalized cold emails referencing specific company details, projects, and pain points
- **Processing Queue** — Priority-based queue with auto-process toggle, 3 concurrent processors, and retry logic
- **SMTP Email System** — Send sequences via Gmail/Outlook with AES-256 encrypted credentials and unsubscribe compliance
- **Dashboard Notifications** — Real-time alerts for unsubscribes, high-intent leads, and system events
- **Make.com Integration** — MCP-connected for scenario management, 141 tools available
- **Duplicate Detection** — Catches matching leads and stores them separately for review

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| Database | SQLite (dev), PostgreSQL (prod) via Prisma ORM v6 |
| AI | Any OpenAI-compatible endpoint (AWS Bedrock, proxies, etc.) |
| Email | Nodemailer (SMTP), AES-256 encryption |
| Crawling | Modal-hosted Crawl4AI with direct-fetch fallback |
| Automation | Make.com MCP integration (141 tools) |
| UI | Dark glassmorphism, Inter font, Material Symbols |

## Setup

```bash
cd leadflowx-app
npm install
cp .env.example .env   # Configure your API keys
npx prisma db push
npm run dev
```

Open http://localhost:3000. Use ngrok for Make.com webhook testing.

## Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite for dev, PostgreSQL for prod |
| `AWS_BASE_URL` | AI chat completions endpoint |
| `AWS_API_KEY` | AI provider API key |
| `AWS_MODEL` | AI model name |
| `MAKE_MCP_TOKEN` | Make.com MCP integration token |
| `NEXT_PUBLIC_APP_URL` | Public URL (ngrok for local dev) |
| `MODAL_CRAWLER_URL` | Web crawling service URL |
| `ENCRYPTION_KEY` | AES-256 key for SMTP password storage |

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/webhooks/lead` | POST | Create lead from external source (15 fields) |
| `/api/agents/pipeline` | GET/POST | List unprocessed leads / Run full AI pipeline |
| `/api/agents/enrich` | POST | Enrich lead only |
| `/api/agents/score` | POST | Score intent only |
| `/api/agents/draft` | POST | Draft outreach only |
| `/api/queue` | GET/POST | Queue status / Process now / Toggle auto-process |
| `/api/notifications` | GET/POST/PUT | Dashboard notifications |
| `/api/unsubscribe` | GET/POST/HEAD | Unsubscribe handling |
| `/api/email-accounts` | CRUD | Manage SMTP accounts |
| `/api/email-accounts/test` | POST | Verify SMTP connection |
| `/api/sequences/process` | POST | Send due sequence emails |

## Lead Fields

| Field | Required | Purpose |
|---|---|---|
| name | Yes | Personalization |
| email | Yes | Contact + unsubscribe |
| company | No | AI crawls website for research |
| title | No | Decision-making power for scoring |
| bio | No | Lead's own description — used by AI |
| companyWebsite | No | AI crawls this for deep research |
| industry | No | Market context |
| companySize | No | Scoring factor |
| interests | No | Shapes outreach angle |
| linkedin, phone, location, notes, source, campaignId | No | Additional context |

## Documentation

- [Make.com Workflow Guide](leadflowx-app/docs/MAKE_COM_WORKFLOW_GUIDE.md) — Scenario architecture and data flow
- [Make.com Setup Guide](leadflowx-app/docs/MAKE_COM_SETUP_GUIDE.md) — Configuration, testing, and troubleshooting

## CI/CD

GitHub Actions in `.github/workflows/ci.yml` runs type checking and build verification on every push and PR.

## License

Private. IBM AI Builders Challenge submission.
