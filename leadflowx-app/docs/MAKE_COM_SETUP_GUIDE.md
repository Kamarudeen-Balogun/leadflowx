# LeadFlowX — Complete Make.com Setup Guide

> Your Make.com integration is 90% done. This guide covers the remaining 10% (manual steps in Make.com UI) and how to test everything.

---

## What's Already Done (Automated)

✅ Scenario 1 "Lead Capture" — built, active, valid
✅ Scenario 2 "Safety Net" — built, active, valid
✅ All module connections and data mappings configured via MCP
✅ All URLs point to your ngrok tunnel: `https://chip-chaplain-tapeless.ngrok-free.dev`
✅ Pipeline endpoint (`/api/agents/pipeline`) handles enrich → score → draft in one call
✅ Unsubscribe system with dashboard notifications
✅ SMTP email sending with Nodemailer
✅ Notification panel wired to real data

---

## What You Need to Do in Make.com UI

### Step 1: Change Scenario 2 Trigger to Schedule

Scenario 2 currently uses a webhook trigger. Change it to a **schedule** so it polls automatically:

1. Go to **https://eu1.make.com** → Open scenario **"Safety Net"**
2. Click on **Module 1** ("Schedule / Manual Trigger")
3. Change the trigger from **Webhook** to **Schedule**:
   - Set interval: **Every 15 minutes**
   - This catches any leads that Scenario 1 missed
4. Click **Save**

> **Why?** Scenario 1 handles leads in real-time via webhook. Scenario 2 is your safety net — if ngrok goes down or a webhook fails, Scenario 2 polls every 15 minutes and processes any stuck leads.

### Step 2: Verify Scenario 1 Webhook Interface

1. Open scenario **"Lead Capture"**
2. Click **Module 1** ("New Lead Inbound")
3. Verify the interface fields match:
   ```
   name     (text)
   email    (text)
   company  (text)
   phone    (text)
   title    (text)
   source   (text)
   linkedin (text)
   location (text)
   campaignId (text)
   ```
4. If you want to add more fields, click **Add** and name them — they'll be available as `{{1.fieldName}}`

### Step 3: Verify Data Mapping in Module 3 (Create Lead)

1. Click **Module 3** ("Create Lead in LeadFlowX")
2. Check the **Body** tab — you should see these field mappings:
   ```
   name      → {{2.name}}
   email     → {{2.email}}
   company   → {{2.company}}
   phone     → {{2.phone}}
   title     → {{2.title}}
   source    → {{2.source}}
   linkedin  → {{2.linkedin}}
   location  → {{2.location}}
   campaignId → {{2.campaignId}}
   ```
3. These map directly to what `/api/webhooks/lead` expects

### Step 4: Verify Data Mapping in Module 4 (Run Pipeline)

1. Click **Module 4** ("Run AI Pipeline")
2. Check the **Body** tab:
   ```
   leadId → {{3.data.leadId}}
   ```
3. This takes the `leadId` from the response of Module 3 (lead creation) and passes it to the pipeline

### Step 5: Run Scenario 1 Once to Confirm

1. In Scenario 1, click **Run once** (bottom left)
2. Copy the webhook URL shown
3. In a new terminal, send a test lead:
   ```bash
   curl -X POST https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93 \
     -H "Content-Type: application/json" \
     -d '{
       "name": "John Doe",
       "email": "john@testcorp.com",
       "company": "Test Corp",
       "title": "CTO",
       "source": "WEB_FORM"
     }'
   ```
4. Watch the scenario execution in Make.com — all 4 modules should turn green
5. Check your LeadFlowX dashboard — the lead should appear with AI enrichment data

---

## Complete Data Flow Reference

### Scenario 1: Lead Capture (Real-time)

```
Module 1: Webhook
  Receives: name, email, company, phone, title, source, linkedin, location, campaignId
      │
      ▼
Module 2: Set Variables
  Maps: {{1.name}} → {{2.name}}, etc.
  (Creates clean variable references for downstream modules)
      │
      ▼
Module 3: POST /api/webhooks/lead
  Sends: { name, email, company, phone, title, source, linkedin, location, campaignId }
  Returns: { status: "created", leadId: "clxxx..." }
      │
      ▼
Module 4: POST /api/agents/pipeline
  Sends: { leadId: "{{3.data.leadId}}" }
  Returns: {
    leadId, score, stage, name, email, company,
    steps: [
      { step: "enrich", status: "done", contextSummary, signals },
      { step: "score", status: "done", score: 85, reasoning },
      { step: "draft", status: "done", subject, confidence }
    ]
  }
```

### Scenario 2: Safety Net (Scheduled polling)

```
Module 1: Schedule (every 15 min)
      │
      ▼
Module 2: GET /api/agents/pipeline?stage=INBOUND
  Returns: { leads: [{ leadId, name, email, company, ... }] }
      │
      ▼ (iterates over each lead)
Module 3: POST /api/agents/pipeline
  Sends: { leadId: "{{2.leads[].leadId}}" }
  Returns: { leadId, score, stage, steps: [...] }
```

### What LeadFlowX Expects (Field Reference)

| Field | Required | Type | Description |
|-------|----------|------|-------------|
| name | ✅ | string | Full name |
| email | ✅ | string | Email (must be unique) |
| company | ❌ | string | Company name |
| phone | ❌ | string | Phone number |
| title | ❌ | string | Job title |
| source | ❌ | string | WEB_FORM, LINKEDIN, CAMPAIGN, REFERRAL, etc. |
| linkedin | ❌ | string | LinkedIn profile URL |
| location | ❌ | string | City/Country |
| campaignId | ❌ | string | Campaign reference ID |

---

## Email & Unsubscribe Flow

### Setup SMTP (One-time)

1. Go to **http://localhost:3000/email-setup** (or your ngrok URL)
2. Click **Add Email Account**
3. Fill in:
   - Email: `affiliatetoolspro@gmail.com`
   - Provider: `gmail`
   - SMTP Host: `smtp.gmail.com` (auto-filled)
   - SMTP Port: `587` (auto-filled)
   - Password: Your Gmail App Password (`wzbg artm nfzw lsdi` from .env)
4. Click **Save**
5. Click **Test Connection** to verify

### How Unsubscribe Works

```
1. Email sent with unsubscribe link:
   https://chip-chaplain-tapeless.ngrok-free.dev/api/unsubscribe?email=lead@example.com&leadId=xxx

2. Lead clicks the link
      │
      ▼
3. GET /api/unsubscribe processes:
   ✅ Creates Unsubscribe record
   ✅ Marks lead as unsubscribed
   ✅ Cancels ALL active email sequences
   ✅ Creates dashboard notification: "Lead Unsubscribed — Review and delete lead"
      │
      ▼
4. You see the notification in the dashboard bell icon
   → Click it → Goes to the lead's page
   → You can review and delete the lead
```

### Sending Sequence Emails

```bash
# Process all active sequences (send any due emails)
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/sequences/process
```

This checks all active sequences, sends emails that are due, and skips unsubscribed leads.

---

## Testing Checklist

### Test 1: Full Pipeline via Make.com
```bash
# Send lead through Make.com webhook
curl -X POST https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93 \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","company":"Acme Inc","title":"VP Sales","source":"WEB_FORM"}'

# Check lead was created
curl https://chip-chaplain-tapeless.ngrok-free.dev/api/leads

# Check pipeline ran (should have aiContextSummary and intentScore)
# Look at the lead in the dashboard
```

### Test 2: Pipeline Directly
```bash
# Run pipeline for a specific lead
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/agents/pipeline \
  -H "Content-Type: application/json" \
  -d '{"leadId": "YOUR_LEAD_ID"}'
```

### Test 3: Unsubscribe Flow
```bash
# Unsubscribe a lead
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/unsubscribe \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "leadId": "YOUR_LEAD_ID"}'

# Check notification appeared
curl https://chip-chaplain-tapeless.ngrok-free.dev/api/notifications
```

### Test 4: SMTP Connection
```bash
# Test your email account
curl -X POST https://chip-chaplain-tapeless.ngrok-free.dev/api/email-accounts/test \
  -H "Content-Type: application/json" \
  -d '{"accountId": "YOUR_ACCOUNT_ID"}'
```

---

## Architecture Summary

```
                    ┌──────────────────────────────┐
                    │   EXTERNAL SOURCES            │
                    │   Forms │ LinkedIn │ Ads      │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   SCENARIO 1: Lead Capture    │
                    │   (Real-time webhook)         │
                    │                              │
                    │   Webhook → Map → Create →    │
                    │              Pipeline          │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   LEADFLOWX                   │
                    │                              │
                    │   /api/webhooks/lead          │
                    │     → Creates lead in DB      │
                    │                              │
                    │   /api/agents/pipeline        │
                    │     → Enrich (AI)             │
                    │     → Score (AI)              │
                    │     → Draft (AI, if ≥80)      │
                    │     → Notify dashboard        │
                    │                              │
                    │   /api/sequences/process      │
                    │     → Send emails via SMTP    │
                    │     → Skip unsubscribed       │
                    │                              │
                    │   /api/unsubscribe            │
                    │     → Cancel sequences        │
                    │     → Dashboard alert         │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │   SCENARIO 2: Safety Net      │
                    │   (Every 15 min)              │
                    │                              │
                    │   Poll → Process stuck leads  │
                    └──────────────────────────────┘
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| ngrok URL changed | Update `NEXT_PUBLIC_APP_URL` in .env, then update Module 3 & 4 URLs in Make.com |
| Webhook not triggering | Check ngrok is running: `ngrok http 3000` |
| Pipeline returns error | Check AI provider is configured (AWS_MODEL, AWS_API_KEY, AWS_BASE_URL) |
| Email not sending | Check SMTP account is added at /email-setup, test connection |
| Unsubscribe not working | Check NEXT_PUBLIC_APP_URL is correct (unsubscribe link uses this) |
| Scenario shows "invalid" | Open in Make.com UI, check for red error badges on modules |
