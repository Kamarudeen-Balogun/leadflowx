# LeadFlowX Email System Setup Guide

This guide covers everything you need to set up for the email verification and notification system to work properly.

---

## 📧 Email Types Available

### Authentication Emails
1. **Verification Code Email** - Sent when users sign up
2. **Password Reset Email** - Sent when users request password reset
3. **Welcome Email** - Sent after successful email verification
4. **Email Change Confirmation** - Sent when users change their email

### Notification Emails (Interval Updates)
1. **Daily Digest** - Daily summary of lead activity
2. **Weekly Digest** - Weekly summary with detailed stats
3. **High-Intent Lead Alert** - Real-time alert for hot leads
4. **Reply Received** - Notification when leads reply to outreach

### Personalized Segment Emails
1. **Onboarding Email** - For new users (first 7 days)
2. **Active Free User** - High engagement, no subscription
3. **Upgrade Candidate** - Hitting free plan limits
4. **High Value Prospect** - High potential to convert
5. **Trial Expired** - Trial ended, didn't convert
6. **Dormant User** - Signed up but never used
7. **Re-engagement** - Inactive but had activity
8. **At Risk Churn** - Was active, now declining
9. **Power User Appreciation** - High engagement, paying customer

---

## 🔧 Required Setup

### 1. Resend Email Service

#### Step 1: Create Resend Account
1. Go to [resend.com](https://resend.com)
2. Sign up for a free account
3. Verify your email address

#### Step 2: Add and Verify Your Domain
1. In Resend dashboard, go to **Domains**
2. Click **Add Domain**
3. Add your domain (e.g., your personal domain)
4. Add the required DNS records to your domain:
   - **MX Record**: Provided by Resend
   - **TXT Record (SPF)**: Provided by Resend
   - **TXT Record (DKIM)**: Copy the value from Resend dashboard

#### Step 3: Get API Key
1. Go to **API Keys** in Resend dashboard
2. Click **Create API Key**
3. Name it `LeadFlowX Production`
4. Copy the API key (starts with `re_`)

#### Step 4: Add to Environment Variables
```env
RESEND_API_KEY="re_your_api_key_here"
RESEND_FROM_EMAIL="kamaruden@yourdomain.com"
```

**Note:** The sender name is set to: `Kamaruden, CEO @LeadFlowX`

---

### 2. Supabase Setup

#### Step 1: Create Supabase Project
1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Wait for the project to be provisioned

#### Step 2: Get API Credentials
1. Go to **Project Settings** → **API**
2. Copy the following:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **service_role key** (`SUPABASE_SERVICE_ROLE_KEY`) - Keep this secret!

#### Step 3: Configure Authentication
1. Go to **Authentication** → **Providers**
2. Enable **Email** provider
3. Configure settings:
   - Enable email confirmations (optional, we handle this ourselves)
   - Set secure password requirements

---

### 3. Environment Variables Checklist

Create a `.env` file with all required variables:

```env
# ===========================================
# Database
# ===========================================
DATABASE_URL="postgresql://..."

# ===========================================
# Supabase
# ===========================================
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJ..."
SUPABASE_SERVICE_ROLE_KEY="eyJ..."

# ===========================================
# Resend Email Service
# ===========================================
RESEND_API_KEY="re_your_api_key"
RESEND_FROM_EMAIL="kamaruden@yourdomain.com"

# ===========================================
# App URL (for email links)
# ===========================================
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"

# ===========================================
# Cron Secret (for securing cron endpoints)
# ===========================================
CRON_SECRET="your-random-secret-here"
```

---

## 🔄 Setting Up Supabase Cron Jobs

The cron jobs run automatically on a schedule. Here's how to set them up:

### Option 1: Using Supabase SQL Editor

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Run the following SQL to enable pg_cron:

```sql
-- Enable pg_cron extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;
```

4. Add the cron jobs:

```sql
-- ── Daily Segment Email Job (Runs at 9 AM UTC daily) ─────────────────────────
SELECT cron.schedule(
  'daily-segment-emails',
  '0 9 * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://your-app.vercel.app/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_CRON_SECRET_HERE'
      ),
      body := jsonb_build_object('all', true)
    );
  $$
);

-- ── Weekly Digest Job (Runs Monday at 9 AM UTC) ──────────────────────────────
SELECT cron.schedule(
  'weekly-digest-emails',
  '0 9 * * 1',
  $$
  SELECT
    net.http_post(
      url := 'https://your-app.vercel.app/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_CRON_SECRET_HERE'
      ),
      body := jsonb_build_object('all', true)
    );
  $$
);

-- ── Dormant User Re-engagement (Runs Wednesday at 10 AM UTC) ────────────────
SELECT cron.schedule(
  'dormant-user-emails',
  '0 10 * * 3',
  $$
  SELECT
    net.http_post(
      url := 'https://your-app.vercel.app/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_CRON_SECRET_HERE'
      ),
      body := jsonb_build_object('segment', 'dormant')
    );
  $$
);

-- ── Trial Expiring Soon Alert (Runs daily at 8 AM UTC) ──────────────────────
SELECT cron.schedule(
  'trial-expiring-alerts',
  '0 8 * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://your-app.vercel.app/api/cron/send-segment-emails',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_CRON_SECRET_HERE'
      ),
      body := jsonb_build_object('segment', 'trial_expired')
    );
  $$
);
```

### Option 2: Using GitHub Actions (Alternative)

Create `.github/workflows/email-cron.yml`:

```yaml
name: Email Automation Cron Jobs

on:
  schedule:
    # Daily at 9 AM UTC
    - cron: '0 9 * * *'
    # Weekly on Monday at 9 AM UTC
    - cron: '0 9 * * 1'
    # Wednesday at 10 AM UTC for dormant users
    - cron: '0 10 * * 3'
  workflow_dispatch: # Allow manual trigger

jobs:
  send-segment-emails:
    runs-on: ubuntu-latest
    steps:
      - name: Send Segment Emails
        run: |
          curl -X POST "${{ secrets.APP_URL }}/api/cron/send-segment-emails" \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            -H "Content-Type: application/json" \
            -d '{"all": true}'
```

---

## 🧪 Testing Email Delivery

### Test Resend Integration

1. Go to Resend Dashboard → **Emails**
2. Send a test email from the dashboard
3. Verify it arrives in your inbox

### Test in Development

```bash
# Start your development server
npm run dev

# Test signup flow
# 1. Go to http://localhost:3000/auth/signup
# 2. Enter your email
# 3. Check console for the verification code (in development)
# 4. Or check your email inbox
```

### Test API Endpoints

```bash
# Test segment distribution (preview)
curl -X GET "https://your-app.vercel.app/api/cron/send-segment-emails" \
  -H "Authorization: Bearer YOUR_CRON_SECRET"

# Test sending emails (dry run)
curl -X POST "https://your-app.vercel.app/api/cron/send-segment-emails" \
  -H "Authorization: Bearer YOUR_CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"dryRun": true}'

# Send to dormant users only
curl -X POST "https://your-app.vercel.app/api/cron/send-segment-emails" \
  -H "Authorization: Bearer YOUR_CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"segment": "dormant"}'
```

---

## 🚨 Troubleshooting

### Emails not sending?

1. **Check Resend API Key**
   - Ensure `RESEND_API_KEY` is set correctly
   - Verify the key is active in Resend dashboard

2. **Check Domain Verification**
   - Go to Resend → Domains
   - Ensure your domain shows as "Verified"
   - Check DNS records are correct

3. **Check Sender Email**
   - Must use a verified domain
   - Format: `Kamaruden, CEO @LeadFlowX <kamaruden@yourdomain.com>`

4. **Check Logs**
   - Resend Dashboard → Emails shows send history
   - Check server console for error messages

### Verification codes not working?

1. **Check Database Connection**
   - Verify `DATABASE_URL` is correct
   - Run `npx prisma db push` to sync schema

2. **Check Code Expiration**
   - Codes expire in 10 minutes
   - Check server time is correct

3. **Check Rate Limits**
   - Maximum 5 attempts per code
   - Wait before requesting new code

---

## 📊 Email Analytics

Track email performance in Resend Dashboard:
- **Delivery Rate** - Percentage of emails delivered
- **Open Rate** - Percentage of emails opened
- **Click Rate** - Percentage of links clicked
- **Bounce Rate** - Percentage of emails bounced

---

## 🔐 Security Best Practices

1. **Never commit API keys** to git
2. **Use environment variables** for all secrets
3. **Rotate API keys** periodically
4. **Monitor email logs** for suspicious activity
5. **Set up rate limiting** to prevent abuse
6. **Use HTTPS** for all API endpoints
7. **Use strong CRON_SECRET** to protect cron endpoints

---

## 📝 Summary

### Required for Basic Email Verification:
- ✅ Resend account with verified domain
- ✅ Supabase project with database
- ✅ Environment variables configured
- ✅ Database schema synced

### Required for Automated Emails:
- ✅ Cron jobs set up in Supabase or GitHub Actions
- ✅ CRON_SECRET configured
- ✅ App deployed to Vercel

### Email Sender:
- **Name**: Kamaruden, CEO @LeadFlowX
- **Email**: kamaruden@yourdomain.com

### Cron Jobs Schedule:
| Job | Schedule | Description |
|-----|----------|-------------|
| Daily Segment Emails | 9 AM UTC daily | Sends to all segments |
| Weekly Digest | 9 AM UTC Monday | Weekly summary |
| Dormant Users | 10 AM UTC Wednesday | Re-engagement emails |
| Trial Expiring | 8 AM UTC daily | Trial expiration alerts |

All cron jobs run automatically once configured!