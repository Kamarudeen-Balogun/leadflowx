# LeadFlowX — Make.com Automation Workflow Guide

> Complete guide to setting up Make.com (Integromat) scenarios that connect external lead sources to your LeadFlowX website.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        LEAD SOURCES                                 │
│                                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │ Web Form │  │ LinkedIn │  │ Campaign │  │ 3rd Party Apps   │   │
│  │ (website)│  │  Ads     │  │  Emails  │  │ (HubSpot, etc.)  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘   │
│       │              │              │                 │              │
└───────┼──────────────┼──────────────┼─────────────────┼──────────────┘
        │              │              │                 │
        ▼              ▼              ▼                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     MAKE.COM SCENARIOS                               │
│                                                                     │
│  Scenario 1: Lead Capture      → POST /api/webhooks/lead           │
│  Scenario 2: Lead Enrichment   → POST /api/agents/enrich           │
│  Scenario 3: Intent Scoring    → POST /api/agents/score            │
│  Scenario 4: Outreach Draft    → POST /api/agents/draft            │
│  Scenario 5: Notifications     → Slack / Email / SMS               │
│                                                                     │
└─────────────────────────────┬───────────────────────────────────────┘
                              │ HTTP Webhooks
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    LEADFLOWX WEBSITE                                 │
│                                                                     │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐     │
│  │  API Routes  │  │  AI Agents   │  │   SQLite / PostgreSQL  │     │
│  │  /api/...    │  │  enrich,     │  │   Lead, Organization,  │     │
│  │              │  │  score,      │  │   Event, AgentAction   │     │
│  │              │  │  draft       │  │                        │     │
│  └─────────────┘  └──────────────┘  └────────────────────────┘     │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  Frontend (Next.js)                                         │    │
│  │  Dashboard → Pipeline → Lead Detail → AI Agents → Settings  │    │
│  └─────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

1. **Make.com account** — Free plan works for testing, Pro plan for production
2. **LeadFlowX deployed** — Your website must be accessible via a public URL (use ngrok for local testing)
3. **API endpoints available:**
   - `POST https://your-site.com/api/webhooks/lead` — Create a new lead
   - `POST https://your-site.com/api/agents/enrich` — Trigger AI enrichment
   - `POST https://your-site.com/api/agents/score` — Trigger intent scoring
   - `POST https://your-site.com/api/agents/draft` — Trigger outreach drafting

---

## Scenario 1: Lead Capture (Inbound → LeadFlowX)

**Purpose:** When a new lead comes from ANY source, create it in LeadFlowX.

### Trigger Modules (choose one per scenario or combine):

#### Option A: Google Forms / Typeform / Webhook
```
Module 1: Webhooks → Custom Webhook
  ├── Name: "New Lead Inbound"
  ├── Method: POST
  ├── Expected fields:
  │     ├── name (text)
  │     ├── email (text)
  │     ├── company (text)
  │     ├── phone (text, optional)
  │     ├── title (text, optional)
  │     ├── source (text) ← "web_form", "campaign", "linkedin", etc.
  │     ├── campaign_id (text, optional)
  │     └── linkedin (text, optional)
  └── Webhook URL: (copy this → paste into your form's action URL)
```

#### Option B: LinkedIn Lead Gen Ads
```
Module 1: LinkedIn Ads → Watch Lead Gen Forms
  ├── Connection: Your LinkedIn Ads account
  └── Polling interval: 1 minute
```

#### Option C: Facebook/Meta Lead Ads
```
Module 1: Facebook Lead Ads → Watch Leads
  ├── Connection: Your Facebook Page
  └── Polling interval: 1 minute
```

#### Option D: Email Campaign Responses
```
Module 1: Gmail/Outlook → Watch Emails
  ├── Filter: Subject contains "interested" OR "demo" OR "pricing"
  └── Polling interval: 5 minutes
```

### Processing Modules:
```
Module 2: Tools → Set Multiple Variables
  ├── name: {{1.name}}
  ├── email: {{1.email}}
  ├── company: {{1.company}}
  ├── source: {{1.source}} or "make_com" (default)
  └── campaign_id: {{1.campaign_id}} (if available)

Module 3: HTTP → Make a Request
  ├── URL: https://your-site.com/api/webhooks/lead
  ├── Method: POST
  ├── Headers:
  │     Content-Type: application/json
  ├── Body (raw JSON):
  │     {
  │       "name": "{{name}}",
  │       "email": "{{email}}",
  │       "company": "{{company}}",
  │       "phone": "{{phone}}",
  │       "title": "{{title}}",
  │       "source": "{{source}}",
  │       "campaignId": "{{campaign_id}}",
  │       "linkedin": "{{linkedin}}"
  │     }
  └── Parse response: Yes
```

### Error Handling:
```
Module 4 (on error): Tools → Email/Send notification
  ├── To: admin@your-company.com
  ├── Subject: "LeadFlowX: Lead capture failed"
  └── Body: {{error.message}}
```

---

## Scenario 2: Lead Enrichment (AI Agent)

**Purpose:** When a new lead is created, trigger AI enrichment to build context.

### Trigger:
```
Module 1: Webhooks → Custom Webhook
  ├── Name: "Enrichment Trigger"
  ├── OR use: HTTP → Poll your API
  │     GET https://your-site.com/api/leads?stage=INBOUND
  │     Filter: leads where aiProcessing = true
  └── Polling interval: 2 minutes
```

### Processing:
```
Module 2: HTTP → Make a Request
  ├── URL: https://your-site.com/api/agents/enrich
  ├── Method: POST
  ├── Headers:
  │     Content-Type: application/json
  ├── Body (raw JSON):
  │     {
  │       "leadId": "{{1.leadId}}",
  │       "name": "{{1.name}}",
  │       "company": "{{1.company}}",
  │       "email": "{{1.email}}",
  │       "title": "{{1.title}}",
  │       "linkedin": "{{1.linkedin}}"
  │     }
  └── Parse response: Yes

Module 3: Tools → Router (branch on result)
  ├── Route A (success): → Trigger Scenario 3 (Intent Scoring)
  └── Route B (failure): → Send error notification
```

**Note:** The AI enrichment is handled by LeadFlowX's built-in AI agent (`src/lib/ai-agent.ts`). Make.com just triggers it and passes the lead data. The AI model (configured via `AWS_BASE_URL`, `AWS_API_KEY`, `AWS_MODEL` in `.env`) does the actual analysis.

---

## Scenario 3: Intent Scoring

**Purpose:** After enrichment, score the lead's purchase intent.

### Trigger:
```
Module 1: Webhooks → Custom Webhook
  ├── Name: "Scoring Trigger"
  ├── Called by: Scenario 2 (on success)
  └── Or: Poll every 5 min for leads in AI_QUALIFYING stage
```

### Processing:
```
Module 2: HTTP → Make a Request
  ├── URL: https://your-site.com/api/agents/score
  ├── Method: POST
  ├── Body:
  │     {
  │       "leadId": "{{leadId}}",
  │       "name": "{{name}}",
  │       "company": "{{company}}",
  │       "title": "{{title}}",
  │       "contextSummary": "{{aiContextSummary}}",
  │       "signals": "{{aiSignals}}"
  │     }
  └── Parse response: Yes

Module 3: Tools → Router (branch on score)
  ├── Route A (score >= 80): → HIGH INTENT path
  │     └── Module 4a: Trigger Scenario 4 (Outreach Draft)
  │     └── Module 4b: Send Slack/email notification "High intent lead!"
  ├── Route B (score 50-79): → Continue nurturing
  │     └── Module 4c: Add to email nurture sequence
  └── Route C (score < 50): → Low priority
        └── Module 4d: Tag as "nurture-long-term"
```

---

## Scenario 4: Outreach Draft

**Purpose:** For high-intent leads, generate a personalized outreach email.

### Trigger:
```
Module 1: Webhooks → Custom Webhook
  ├── Name: "Outreach Trigger"
  ├── Called by: Scenario 3 (when score >= 80)
  └── Or: Poll for HIGH_INTENT leads without outreach drafts
```

### Processing:
```
Module 2: HTTP → Make a Request
  ├── URL: https://your-site.com/api/agents/draft
  ├── Method: POST
  ├── Body:
  │     {
  │       "leadId": "{{leadId}}",
  │       "name": "{{name}}",
  │       "company": "{{company}}",
  │       "title": "{{title}}",
  │       "contextSummary": "{{aiContextSummary}}",
  │       "signals": "{{aiSignals}}"
  │     }
  └── Parse response: Yes

Module 3: Tools → Router
  ├── Route A (confidence >= 80): → Auto-notify for review
  │     └── Send notification: "Draft ready for {{name}} — {{confidence}}% confidence"
  └── Route B (confidence < 80): → Flag for manual review
        └── Send notification: "Low confidence draft for {{name}} — needs human editing"
```

---

## Scenario 5: Notifications

**Purpose:** Alert the team when important events happen.

### Trigger:
```
Module 1: Webhooks → Custom Webhook
  ├── Name: "Notification Trigger"
  └── Called by: any scenario above
```

### Notification Modules (choose your channel):

#### Slack:
```
Module 2: Slack → Create a Message
  ├── Channel: #sales-leads
  ├── Text: "🔥 High Intent Lead: {{name}} from {{company}} (Score: {{score}}/100)"
  └── Fields:
        ├── Source: {{source}}
        ├── Campaign: {{campaignId}}
        └── View: {{NEXT_PUBLIC_APP_URL}}/leads/{{leadId}}
```

#### Email:
```
Module 2: Gmail/Outlook → Send Email
  ├── To: sales-team@your-company.com
  ├── Subject: "[LeadFlowX] {{name}} — Intent Score: {{score}}/100"
  └── Body: (HTML template with lead details + link to dashboard)
```

#### SMS (for urgent leads):
```
Module 2: Twilio → Send SMS
  ├── To: +1XXXXXXXXXX (sales director)
  └── Body: "LeadFlowX: {{name}} from {{company}} scored {{score}}/100. Review: {{url}}"
```

---

## Lead Source Tracking

Every lead has a `source` field. Use these values to track where leads come from:

| Source Value     | Meaning                          | Make.com Trigger                    |
|-----------------|----------------------------------|-------------------------------------|
| `WEB_FORM`      | Website contact/demo form        | Webhook from your website           |
| `CAMPAIGN`      | Email/marketing campaign         | Campaign tool webhook               |
| `LINKEDIN`      | LinkedIn ads or organic          | LinkedIn Ads module                 |
| `REFERRAL`      | Referred by existing customer    | Manual or CRM trigger               |
| `CONFERENCE`    | Trade show / event               | Manual entry or event tool webhook  |
| `COLD_OUTREACH` | Outbound prospecting             | Manual entry                        |
| `WEBHOOK`       | Generic webhook integration      | Any external webhook                |
| `MAKE_COM`      | Captured via Make.com scenario   | Make.com webhook scenario           |
| `API`           | Direct API call                  | External system API                 |
| `OTHER`         | Uncategorized                    | Manual entry                        |

### Testing Automation by Source:

1. **WEB_FORM test:** Submit your website's "New Lead" form → check Make.com webhook receives it → verify lead appears in LeadFlowX pipeline
2. **CAMPAIGN test:** Send a test campaign email with a tracked link → simulate a response → verify Make.com captures it
3. **LINKEDIN test:** Use LinkedIn's test lead gen form → verify Make.com LinkedIn module picks it up
4. **REFERRAL test:** Manually create a lead with source=REFERRAL via the API → verify enrichment triggers
5. **WEBHOOK test:** Use curl/Postman to POST to `/api/webhooks/lead` → verify full pipeline flow

### Testing with curl:
```bash
# Test: Create a lead via webhook (simulates any external source)
curl -X POST http://localhost:3000/api/webhooks/lead \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Lead",
    "email": "test@example.com",
    "company": "Test Corp",
    "source": "MAKE_COM",
    "campaignId": "camp-001",
    "title": "CTO"
  }'

# Test: Trigger AI enrichment
curl -X POST http://localhost:3000/api/agents/enrich \
  -H "Content-Type: application/json" \
  -d '{
    "leadId": "LEAD_ID_HERE",
    "name": "Test Lead",
    "company": "Test Corp",
    "email": "test@example.com"
  }'

# Test: Trigger intent scoring
curl -X POST http://localhost:3000/api/agents/score \
  -H "Content-Type: application/json" \
  -d '{
    "leadId": "LEAD_ID_HERE",
    "name": "Test Lead",
    "company": "Test Corp",
    "contextSummary": "Strong buying signals detected"
  }'

# Test: Trigger outreach draft
curl -X POST http://localhost:3000/api/agents/draft \
  -H "Content-Type: application/json" \
  -d '{
    "leadId": "LEAD_ID_HERE",
    "name": "Test Lead",
    "company": "Test Corp",
    "contextSummary": "Strong buying signals detected"
  }'
```

---

## Local Testing with ngrok

Since Make.com needs a public URL to reach your API:

```bash
# Install ngrok: https://ngrok.com/download
# Start your dev server:
npm run dev

# In another terminal, expose it:
ngrok http 3000

# Use the ngrok URL (e.g., https://abc123.ngrok.io) as your
# webhook URL in Make.com scenarios:
# https://abc123.ngrok.io/api/webhooks/lead
```

---

## Make.com Scenario Summary

| # | Scenario Name       | Trigger                  | Action                              | Result                    |
|---|---------------------|--------------------------|--------------------------------------|---------------------------|
| 1 | Lead Capture        | Form/Ad/Email webhook    | POST /api/webhooks/lead             | Lead created in DB        |
| 2 | Lead Enrichment     | New lead event / poll    | POST /api/agents/enrich             | AI builds context         |
| 3 | Intent Scoring      | Enrichment complete      | POST /api/agents/score              | Score 0-100 assigned      |
| 4 | Outreach Draft      | Score >= 80              | POST /api/agents/draft              | Email draft generated     |
| 5 | Notifications       | Any high-value event     | Slack / Email / SMS                 | Team alerted              |

---

## Data Flow: Complete Lead Journey

```
1. Lead enters via Form/Campaign/LinkedIn
        │
        ▼
2. Make.com Scenario 1 captures → POST /api/webhooks/lead
        │
        ▼
3. Lead created with status: INBOUND, aiProcessing: true
        │
        ▼
4. Make.com Scenario 2 triggers → POST /api/agents/enrich
        │
        ▼
5. AI agent analyzes lead → context summary + signals generated
        │  Lead moves to: AI_QUALIFYING
        ▼
6. Make.com Scenario 3 triggers → POST /api/agents/score
        │
        ▼
7. AI agent scores intent → score 0-100 assigned
        │
        ├── Score >= 80 → HIGH_INTENT → Scenario 4 (draft) → Notify team
        ├── Score 50-79 → Continue nurturing
        └── Score < 50 → Low priority / archive
        │
        ▼
8. Make.com Scenario 4 triggers → POST /api/agents/draft
        │
        ▼
9. AI agent writes personalized email → stored for review
        │
        ▼
10. Human reviews in LeadFlowX dashboard → Approve/Send
        │
        ▼
11. Lead moves to: READY_FOR_HUMAN → SDR takes over
```
