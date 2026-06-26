# LeadFlowX

Autonomous AI-powered B2B CRM that captures, enriches, scores, and drafts outreach for leads — fully automated.

## Architecture

```
External Sources (Forms, Ads, LinkedIn, Chat, Email)
        │
        ▼
┌─────────────────────────────────────────────┐
│  Make.com Scenarios (Multi-Source)           │
│  1. Lead Capture (webhook, real-time)        │
│  2. Facebook/Instagram Ads                   │
│  3. Google Ads                               │
│  4. LinkedIn Ads                             │
│  5. Chat Widget                              │
│  6. Inbound Email                            │
└──────────────────┬──────────────────────────┘
                   │ POST /api/webhooks/lead
                   ▼
┌─────────────────────────────────────────────┐
│  LeadFlowX (Next.js 16)                      │
│                                              │
│  Source Normalizer → Field Mapping           │
│  Cross-Source Dedup → Smart Merge            │
│                                              │
│  Queue System → AI Pipeline                  │
│    ├── AI-First Enrichment (no crawl if possible) │
│    ├── Modal Crawl (fallback only)           │
│    ├── Intent Scoring (0-100)                │
│    └── Outreach Drafting                     │
│                                              │
│  SMTP Email → Sequences → Unsubscribe        │
│  Dashboard → Notifications → Queue Control   │
│  SQLite / PostgreSQL (Prisma)                │
└─────────────────────────────────────────────┘
```

## Key Features

### Lead Management
- **Multi-Source Ingestion** — 10 source types with automatic field normalization (Facebook Ads, Google Ads, LinkedIn Ads, Instagram Ads, Chat Widget, Inbound Email, LinkedIn Organic, Web Form, Make.com, API)
- **Cross-Source Deduplication** — Same lead from multiple sources merges intelligently (higher-priority source wins on conflicts)
- **Duplicate Detection** — Full duplicates (same name + company + phone) rejected to separate table for review
- **Source Tracking** — `allSources` field tracks every source a lead came from

### AI Pipeline
- **AI-First Enrichment** — Tries AI analysis with available data first, only crawls if AI needs more info (saves Modal costs)
- **Modal Web Crawling** — Crawl4AI with health checks, single-attempt (no retries), immediate fallback to direct fetch
- **Intent Scoring** — Evidence-based scoring (0-100) using AI analysis of lead data, website content, and buying signals
- **Outreach Drafting** — Hyper-personalized cold emails referencing specific company details, projects, and pain points
- **Processing Queue** — Priority-based queue with auto-process toggle, single-threaded (cost-conscious), retry logic (2 attempts)

### Email System
- **SMTP Email** — Send sequences via Gmail/Outlook with AES-256 encrypted credentials
- **Manual/Automated Modes** — Choose to send emails automatically on interval or manually click Send
- **Interval Editing** — Inline editor for sequence intervals (minutes/hours/days) for fast testing
- **Unsubscribe Compliance** — One-click unsubscribe with notification tracking
- **Email Tracking** — Unique tracking IDs on every email for reply matching
- **IMAP Reply Listener** — Automatically checks inbox every 5 minutes for lead replies (no webhook setup needed)
- **Sentiment Analysis** — AI analyzes reply sentiment (positive/negative/interested/etc.)
- **Response Viewer** — Popup on lead details shows all replies with AI analysis and "Run Analysis" button
- **Auto-Actions** — Positive replies move lead to Ready for Human; negative replies cancel sequence

### Dashboard & Monitoring
- **Real-Time KPIs** — Total leads, AI enrichment rate, high-intent prospects with week-over-week trends
- **Target Tracking** — User-configurable KPI targets with progress bars
- **Leads Over Time Chart** — 14-day view of leads created and AI enriched
- **Queue Control** — Manual processing trigger, auto-process toggle, status monitoring
- **Notifications** — Real-time alerts for enrichment, scoring, drafting, failures, and replies (30s polling)
- **Notification Count** — Badge shows unread count instead of just a dot

### UI/UX
- **Light/Dark Mode** — Toggle in Settings, persists per user
- **Skeleton Loading** — Lightweight shimmer animations while data loads
- **Search** — Search leads by name, email, or company with dropdown results
- **Copy to Clipboard** — Email and phone fields have working copy buttons with checkmark feedback
- **Lead Editing** — Edit all lead fields including company size, revenue, industry, bio, notes, interests
- **Silent Refresh** — Adding leads doesn't reload the page, uses callback for instant updates
- **Last Memory** — Form data and scroll position persist across page refreshes
- **Toast Notifications** — Clean feedback for all user actions (save, delete, copy, etc.)

### Security
- **API Key Authentication** — All API routes protected with `x-api-key` header (except public webhooks)
- **Encrypted Credentials** — SMTP passwords encrypted with AES-256-CBC, no hardcoded fallback keys
- **Password Masking** — API responses never expose plaintext passwords
- **Email Reply Security** — Webhook only accepts replies with valid tracking IDs from sent emails

### Integrations
- **Make.com MCP** — 141 tools available for scenario management
- **Modal Deployment** — CI/CD via GitHub Actions with token authentication
- **GitHub Actions** — Automated schema migrations on push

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

| Variable | Purpose | Required |
|---|---|---|
| `DATABASE_URL` | SQLite for dev, PostgreSQL for prod | Yes |
| `AWS_BASE_URL` | AI chat completions endpoint | Yes |
| `AWS_API_KEY` | AI provider API key | Yes |
| `AWS_MODEL` | AI model name | Yes |
| `MAKE_MCP_TOKEN` | Make.com MCP integration token | No |
| `NEXT_PUBLIC_APP_URL` | Public URL (ngrok for local dev) | Yes |
| `MODAL_CRAWLER_URL` | Web crawling service URL | No |
| `ENCRYPTION_KEY` | AES-256 key for SMTP password storage (min 32 chars) | Yes |
| `API_SECRET` | Protects all API routes from unauthorized access | Yes (prod) |
| `NEXT_PUBLIC_API_SECRET` | Frontend API key for authenticated requests | Yes (prod) |
| `MAKE_LEAD_CAPTURE_WEBHOOK` | Make.com webhook URL for lead capture | No |
| `MAKE_ENRICHMENT_WEBHOOK` | Make.com webhook URL for enrichment | No |

Generate secure keys:
```bash
openssl rand -hex 32  # For ENCRYPTION_KEY and API_SECRET
```

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/webhooks/lead` | POST | Create lead from external source (auto-normalizes fields) |
| `/api/sources` | GET | List all available lead sources |
| `/api/agents/pipeline` | GET/POST | List unprocessed leads / Run full AI pipeline |
| `/api/agents/enrich` | POST | Enrich lead only |
| `/api/agents/score` | POST | Score intent only |
| `/api/agents/draft` | POST | Draft outreach only |
| `/api/agents/run` | POST | Run specific agent type |
| `/api/agents/config` | GET/PUT | Agent configuration |
| `/api/queue` | GET/POST | Queue status / Process now / Toggle auto-process |
| `/api/notifications` | GET/POST/PUT/DELETE | Dashboard notifications |
| `/api/unsubscribe` | GET/POST/HEAD | Unsubscribe handling |
| `/api/email-accounts` | CRUD | Manage SMTP accounts |
| `/api/email-accounts/test` | POST | Verify SMTP connection |
| `/api/sequences/process` | POST | Send due sequence emails |
| `/api/leads/[id]/sequence` | GET/POST/PUT/DELETE | Lead email sequences |
| `/api/leads/[id]/replies` | GET | Get all replies for a lead |
| `/api/leads/[id]/close` | POST | Close a lead (won/lost) |
| `/api/email-webhook` | POST | Receive email replies via webhook |
| `/api/email-webhook/analyze` | GET | Manually trigger reply analysis |
| `/api/sentiment` | POST | Analyze text sentiment |
| `/api/settings` | GET/PUT | App settings and KPI targets |
| `/api/duplicates` | GET/DELETE | View and manage duplicate leads |

## Lead Sources

| Source ID | Field Mapping | Priority |
|---|---|---|
| `FACEBOOK_ADS` | full_name, job_title, city, state, website | 7 |
| `INSTAGRAM_ADS` | full_name, phone_number, company | 7 |
| `GOOGLE_ADS` | First_Name, Last_Name, Email, Phone, Company | 7 |
| `LINKEDIN_ADS` | first_name, last_name, job_title, linkedin_url | 7 |
| `CHAT_WIDGET` | visitor_name, message, page_url | 5 |
| `EMAIL_INBOUND` | sender_name, sender_email, subject, body | 3 |
| `LINKEDIN_ORGANIC` | name, headline, profile_url | 5 |
| `WEB_FORM` | All canonical fields | 10 |
| `MAKE_COM` | All canonical fields | 8 |
| `API` | All canonical fields | 10 |

Higher priority sources win on field conflicts during merge.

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

## Testing

### Webhook Testing
```bash
cd leadflowx-app
npx tsx test-webhook.ts make      # Test Make.com webhook
npx tsx test-webhook.ts local     # Test all sources locally
npx tsx test-webhook.ts merge     # Test cross-source merging
npx tsx test-webhook.ts all       # Run all tests
```

### SMTP Testing
```bash
npx tsx test-smtp.ts your-email@example.com
```

### Database Reset
```bash
npx tsx scripts/reset-database.ts --yes
```

## Documentation

- [Make.com Workflow Guide](leadflowx-app/docs/MAKE_COM_WORKFLOW_GUIDE.md) — Scenario architecture and data flow
- [Make.com Setup Guide](leadflowx-app/docs/MAKE_COM_SETUP_GUIDE.md) — Configuration, testing, and troubleshooting

## CI/CD

GitHub Actions workflows:
- **ci.yml** — Main CI pipeline
  - **build** — Type check and build verification (Node.js 22)
  - **deploy-modal** — Deploy crawler to Modal (requires `MODAL_API_ID` and `MODAL_API_SECRET` secrets)
  - **deploy-preview** — Preview deployment placeholder
  - **deploy-production** — Production deployment placeholder
- **schema-migration.yml** — Auto-runs `prisma db push` when schema.prisma changes

## Security Notes

- All API routes require `x-api-key` header (except `/api/webhooks/lead` and `/api/unsubscribe`)
- SMTP passwords encrypted with AES-256-CBC before storage
- Passwords never exposed in API responses (masked as `••••••`)
- `.env` file is gitignored and should never be committed
- Generate unique `ENCRYPTION_KEY` and `API_SECRET` for each environment

## License

Private. IBM AI Builders Challenge submission.
