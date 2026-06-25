# SMTP & Modal Crawler Setup Guide

## What Was Implemented

### 1. SMTP Email Connection with Persistent Storage

**Database Schema Updates:**
- `EmailAccount` model now includes:
  - `isDefault` - Mark one account as default for sending
  - `dailyLimit` - Rate limiting (default 500 emails/day)
  - `emailsSentToday` - Track daily usage
  - `lastResetAt` - Reset counter daily

- `Unsubscribe` model - Track unsubscribed emails
- `Lead.unsubscribed` - Flag leads who unsubscribed

**Security:**
- Passwords encrypted with AES-256 before storing
- Encryption key in environment variables
- Passwords never exposed in API responses

**API Endpoints:**
- `GET /api/email-accounts` - List all accounts (passwords masked)
- `POST /api/email-accounts` - Add new SMTP account
- `PUT /api/email-accounts` - Update account settings
- `DELETE /api/email-accounts?id=xxx` - Remove account

### 2. Unsubscribe System

**How it works:**
1. Every email includes an unsubscribe link
2. Link points to: `https://your-site.com/api/unsubscribe?email=lead@example.com`
3. When clicked:
   - Creates `Unsubscribe` record
   - Marks lead as `unsubscribed: true`
   - Cancels all active email sequences for that lead
   - Prevents future automated emails

**API Endpoints:**
- `POST /api/unsubscribe` - Unsubscribe an email
- `GET /api/unsubscribe` - List all unsubscribed (admin view)
- `HEAD /api/unsubscribe?email=xxx` - Check if unsubscribed

**Dashboard Integration:**
- Unsubscribe notifications appear in dashboard
- Unsubscribed leads show badge in pipeline
- Automatic cancellation of running sequences

### 3. Modal Crawler Service

**What is Modal?**
- Serverless cloud platform for running code
- Perfect for heavy workloads (web crawling, AI processing)
- Pay only for what you use (~$5-10/month for typical usage)

**Architecture:**
```
┌─────────────────────────────────────────────────────────────┐
│  LeadFlowX Next.js App                                       │
│                                                              │
│  ┌──────────────┐                                           │
│  │ AI Agent     │                                           │
│  │ (Enrichment) │                                           │
│  └─────────────┘                                           │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Crawler Client (src/lib/crawler.ts)                 │  │
│  │                                                       │  │
│  │  Calls Modal API endpoint                            │  │
│  │  https://your-username.modal.run/crawl              │  │
│  └──────────────────────────────────────────────────────  │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Modal Cloud (crawler.py)                            │  │
│  │                                                       │  │
│  │  - Crawl4AI for intelligent scraping                │  │
│  │  - Playwright stealth for bot detection bypass      │  │
│  │  - Automatic retries and error handling             │  │
│  │  - Returns clean markdown + metadata                │  │
│  └──────────────────────────────────────────────────────  │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────                                           │
│  │ AI analyzes  │                                           │
│  │ markdown     │                                           │
│  └──────────────┘                                           │
└─────────────────────────────────────────────────────────────┘
```

**Files Created:**
- `modal/crawler.py` - Modal deployment with Crawl4AI + FastAPI
- `modal/README.md` - Deployment instructions
- `src/lib/crawler.ts` - Client library for Next.js
- `src/lib/encryption.ts` - Password encryption utility

---

## Setup Instructions

### Step 1: Configure SMTP Account

1. Go to http://localhost:3000/email-setup
2. Click "Add Email Account"
3. Fill in:
   - **Email**: Your Gmail address (e.g., `you@gmail.com`)
   - **Provider**: Select `gmail`
   - **SMTP Host**: Auto-filled (`smtp.gmail.com`)
   - **SMTP Port**: Auto-filled (`587`)
   - **SMTP User**: Same as email (or leave blank to auto-fill)
   - **SMTP Password**: Your Gmail App Password (NOT regular password)

**How to get Gmail App Password:**
1. Go to https://myaccount.google.com/security
2. Enable 2-Step Verification (required)
3. Go to https://myaccount.google.com/apppasswords
4. Create app password for "Mail"
5. Copy the 16-character password
6. Paste into LeadFlowX

4. Click "Save"
5. The account is now stored persistently in the database

### Step 2: Deploy Modal Crawler

```bash
# Install Modal CLI
pip install modal
modal setup

# Deploy crawler service
cd leadflowx-app/modal
modal deploy crawler.py

# Copy the URL (looks like: https://your-username--leadflowx-crawler-crawl.modal.run)
```

### Step 3: Update Environment Variables

Add to `.env`:

```env
# Modal Crawler
MODAL_CRAWLER_URL="https://your-username--leadflowx-crawler-crawl.modal.run"
MODAL_API_ID="your-modal-api-id"
MODAL_API_SECRET="your-modal-api-secret"

# Encryption (for password storage)
ENCRYPTION_KEY="your-random-32-character-key-here"
```

Generate a random encryption key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex').slice(0, 32))"
```

### Step 4: Test the Integration

```bash
# Test crawler
curl -X POST https://your-username.modal.run/crawl \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'

# Test unsubscribe
curl -X POST http://localhost:3000/api/unsubscribe \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com"}'
```

---

## How It Works

### Email Sending Flow

1. User creates email sequence on lead detail page
2. Sequence stored in database with status "draft"
3. User clicks "Activate"
4. Background job checks for ready emails
5. Fetches email account credentials (decrypted)
6. Sends email via SMTP using Nodemailer
7. Updates sequence email status to "sent"
8. Schedules next email based on interval

### Unsubscribe Flow

1. Lead receives email with unsubscribe link
2. Link: `https://your-site.com/api/unsubscribe?email=lead@example.com&leadId=xxx`
3. GET request creates Unsubscribe record
4. Lead marked as unsubscribed
5. All active sequences for that lead cancelled
6. Dashboard shows notification
7. Future automated emails skip this lead

### Crawling Flow

1. AI agent needs to enrich a lead
2. Calls `crawlWebsite(companyWebsite)` from `src/lib/crawler.ts`
3. Client sends POST request to Modal endpoint
4. Modal runs Crawl4AI in cloud
5. Returns clean markdown + metadata
6. AI analyzes markdown for context
7. Stores enrichment in lead record

---

## Testing

### Test SMTP Connection

```bash
# Send test email
curl -X POST http://localhost:3000/api/email-accounts/test \
  -H "Content-Type: application/json" \
  -d '{"accountId": "your-account-id"}'
```

### Test Unsubscribe

1. Create a lead with email `test@example.com`
2. Create email sequence for that lead
3. Activate sequence
4. Visit: `http://localhost:3000/api/unsubscribe?email=test@example.com`
5. Check that sequence is cancelled
6. Check dashboard for unsubscribe notification

### Test Crawler

```bash
# Test via API
curl -X POST http://localhost:3000/api/crawler/test \
  -H "Content-Type: application/json" \
  -d '{"url": "https://stripe.com"}'

# Check AI enrichment
# 1. Send lead via webhook with company website
# 2. Enable Web Scraper agent with Auto Run
# 3. Watch lead get enriched with real data
```

---

## Security Considerations

### Password Storage
- Passwords encrypted with AES-256 before storing
- Encryption key in environment variables (never in code)
- Passwords never exposed in API responses
- Only decrypted when actually sending email

### Rate Limiting
- Daily email limit per account (default 500)
- Counter resets daily
- Prevents account suspension

### Unsubscribe Compliance
- Every email includes unsubscribe link
- Unsubscribe processed immediately
- No future emails sent to unsubscribed addresses
- Audit trail in database

---

## Next Steps

### Phase 1: Testing (Week 1)
- [ ] Add SMTP account via UI
- [ ] Send test email
- [ ] Deploy Modal crawler
- [ ] Test webhook with real lead
- [ ] Verify AI enrichment works

### Phase 2: Production (Week 2)
- [ ] Set up production Modal deployment
- [ ] Configure domain for unsubscribe links
- [ ] Set up email authentication (SPF, DKIM, DMARC)
- [ ] Test full flow end-to-end

### Phase 3: Monitoring (Week 3)
- [ ] Add dashboard for email metrics
- [ ] Track open rates, click rates
- [ ] Monitor crawler success rate
- [ ] Set up alerts for failures

---

## Troubleshooting

### SMTP Connection Fails
- Check if App Password is correct (16 characters, no spaces)
- Verify 2-Step Verification is enabled
- Check SMTP host and port
- Check firewall/antivirus blocking port 587

### Modal Deployment Fails
- Check Modal CLI is installed: `modal --version`
- Check authentication: `modal setup`
- Check logs: `modal logs leadflowx-crawler`

### Crawler Returns Empty Content
- Website might be blocking requests
- Try adding delay: `{"url": "...", "delay": 5}`
- Check if JavaScript rendering is needed
- Try different URL (some sites block crawlers)

### Unsubscribe Not Working
- Check unsubscribe link is correct
- Check API endpoint is accessible
- Check database for Unsubscribe record
- Check lead is marked as unsubscribed
