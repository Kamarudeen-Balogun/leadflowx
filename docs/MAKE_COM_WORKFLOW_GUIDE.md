# LeadFlowX — Make.com Automation Workflow Guide

> Complete architecture using 2 Make.com scenarios to run the entire lead pipeline.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    EXTERNAL LEAD SOURCES                     │
│                                                             │
│  Web Forms │ LinkedIn Ads │ Campaigns │ Email │ HubSpot     │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  SCENARIO 1: Lead Capture (ID: 6332798) ✅ Active           │
│                                                             │
│  [Webhook] → [Set Variables] → [POST /api/webhooks/lead]   │
│                                  → [POST /api/agents/pipeline]│
│                                                             │
│  Webhook URL:                                               │
│  https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93│
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│              LEADFLOWX (ngrok tunnel)                        │
│  https://chip-chaplain-tapeless.ngrok-free.dev              │
│                                                             │
│  1. POST /api/webhooks/lead                                 │
│     → Creates lead in DB                                    │
│     → Triggers local AI agents                              │
│     → Triggers Make.com Scenario 2 (backup)                 │
│                                                             │
│  2. POST /api/agents/pipeline                               │
│     → Step 1: ENRICH (AI context + signals)                 │
│     → Step 2: SCORE (intent 0-100)                          │
│     → Step 3: DRAFT (outreach email, if score >= 80)        │
│     → Creates dashboard notification for high-intent leads  │
│                                                             │
│  3. GET /api/unsubscribe?email=x&leadId=y                   │
│     → Marks lead unsubscribed                               │
│     → Cancels all active email sequences                    │
│     → Creates dashboard notification                        │
│                                                             │
│  4. POST /api/sequences/process                             │
│     → Sends scheduled emails via SMTP (Nodemailer)          │
│     → Skips unsubscribed leads                              │
└─────────────────────────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  SCENARIO 2: Lead Pipeline (ID: 6333347) ✅ Active           │
│                                                             │
│  [Webhook/Schedule] → [POST /api/agents/pipeline]           │
│                       → [Router by Score]                   │
│                          ├── High (≥80): Notify team        │
│                          ├── Medium (50-79): Nurture        │
│                          └── Low (<50): Archive             │
│                                                             │
│  Webhook URL:                                               │
│  https://hook.eu1.make.com/157qlqtocgls4386eicu0ahawwbah4sd│
└─────────────────────────────────────────────────────────────┘
```

---

## How the 2 Scenarios Cover Everything

### Scenario 1: Lead Capture
**Does:** Receives leads from ANY external source → creates in LeadFlowX → runs full AI pipeline

| Module | Function |
|--------|----------|
| 1. Custom Webhook | Receives lead data (name, email, company, etc.) |
| 2. Set Variables | Maps webhook fields to standard format |
| 3. HTTP POST | Creates lead via `/api/webhooks/lead` |
| 4. HTTP POST | Runs full pipeline via `/api/agents/pipeline` |

**Trigger:** Webhook (immediate, real-time)

### Scenario 2: Lead Pipeline (Backup / Standalone)
**Does:** Can process any lead through the full pipeline independently

| Module | Function |
|--------|----------|
| 1. Custom Webhook | Triggered manually or by schedule |
| 2. HTTP POST | Runs full pipeline via `/api/agents/pipeline` |
| 3. Router | Branches by intent score (high/medium/low) |

**Trigger:** Webhook or schedule (can be used as backup polling)

---

## The Pipeline Endpoint (Does ALL the AI Work)

`POST /api/agents/pipeline` with `{ "leadId": "xxx" }` runs:

1. **Enrich** → AI analyzes lead, builds context summary + signals
2. **Score** → AI scores purchase intent (0-100)
3. **Draft** → If score ≥ 80, AI writes personalized outreach email
4. **Notify** → Creates dashboard notification for high-intent leads

Each step is skipped if already done (idempotent).

`GET /api/agents/pipeline?stage=INBOUND` returns leads waiting for processing.

---

## Complete Lead Journey

```
1. Lead enters via Form/Campaign/LinkedIn
       │
       ▼
2. Make.com Scenario 1 webhook receives data
       │
       ▼
3. POST /api/webhooks/lead → Lead created (INBOUND)
       │
       ▼
4. POST /api/agents/pipeline → Full AI processing:
       │
       ├── Enrich → Context summary + signals generated
       ├── Score → Intent score 0-100 assigned
       │     ├── ≥80 → HIGH_INTENT → Draft outreach → Dashboard notification
       │     ├── 50-79 → AI_QUALIFYING → Nurture
       │     └── <50 → Low priority
       │
       ▼
5. If high intent:
       │
       ├── Dashboard shows notification: "Lead ready for review"
       ├── AI outreach draft stored in lead record
       ├── Human reviews in dashboard → Approve/Send
       │
       ▼
6. Email sequence activated:
       │
       ├── POST /api/sequences/process sends emails via SMTP
       ├── Every email includes unsubscribe link
       ├── Unsubscribe → cancels sequences + dashboard alert
       │
       ▼
7. Lead moves to READY_FOR_HUMAN → SDR takes over
```

---

## API Endpoints Reference

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/webhooks/lead` | POST | Create lead from external source |
| `/api/agents/pipeline` | GET | List leads ready for processing |
| `/api/agents/pipeline` | POST | Run full AI pipeline for a lead |
| `/api/agents/enrich` | POST | Enrich lead only |
| `/api/agents/score` | POST | Score intent only |
| `/api/agents/draft` | POST | Draft outreach only |
| `/api/sequences/process` | POST | Send due sequence emails |
| `/api/unsubscribe` | GET | Process unsubscribe (link click) |
| `/api/unsubscribe` | POST | Process unsubscribe (API) |
| `/api/unsubscribe` | HEAD | Check if email is unsubscribed |
| `/api/notifications` | GET | List dashboard notifications |
| `/api/email-accounts` | GET/POST/PUT/DELETE | Manage SMTP accounts |
| `/api/email-accounts/test` | POST | Verify SMTP connection |

---

## Testing

### Test the full pipeline:
```bash
# 1. Send a lead through Make.com webhook
curl -X POST https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Lead",
    "email": "test@example.com",
    "company": "Test Corp",
    "title": "CTO",
    "source": "WEB_FORM"
  }'

# 2. Or test directly against the pipeline
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/agents/pipeline \
  -H "Content-Type: application/json" \
  -d '{"leadId": "LEAD_ID_HERE"}'

# 3. Check notifications
curl https://chip-chaplain-tapeless.ngrok-free.dev/api/notifications

# 4. Test unsubscribe
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/unsubscribe \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "leadId": "LEAD_ID_HERE"}'
```

---

## Configuration

### Environment Variables (.env)
```env
NEXT_PUBLIC_APP_URL="https://chip-chaplain-tapeless.ngrok-free.dev"
MAKE_LEAD_CAPTURE_WEBHOOK="https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93"
MAKE_ENRICHMENT_WEBHOOK="https://hook.eu1.make.com/157qlqtocgls4386eicu0ahawwbah4sd"
MAKE_MCP_TOKEN="your-token"
```

### Make.com MCP
Configured in `.qwen/settings.json` — 141 tools available for managing scenarios, webhooks, and data stores programmatically.

---

## Upgrading Beyond 2 Scenarios

If you upgrade to a paid Make.com plan, you can split into dedicated scenarios:

| # | Scenario | Trigger | Action |
|---|----------|---------|--------|
| 1 | Lead Capture | Webhook | POST /api/webhooks/lead |
| 2 | Lead Enrichment | New lead event | POST /api/agents/enrich |
| 3 | Intent Scoring | Enrichment done | POST /api/agents/score |
| 4 | Outreach Draft | Score ≥ 80 | POST /api/agents/draft |
| 5 | Notifications | Any event | Slack / Email / SMS |
