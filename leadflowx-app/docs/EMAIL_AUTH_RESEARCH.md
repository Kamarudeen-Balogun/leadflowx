# Email Authentication Methods for LeadFlowX

## Overview
This document compares email connection methods for sending automated outreach emails.

## Method 1: OAuth 2.0 (Recommended) 

### How it works
- User clicks "Connect Google/Microsoft" button
- Redirects to provider's OAuth consent screen
- User grants permission (send emails, read profile)
- App receives access token + refresh token
- Tokens stored securely, used to send emails via API

### Providers
- **Google OAuth** - Gmail, Google Workspace
- **Microsoft OAuth** - Outlook, Office 365, Hotmail

### Pros
- ✅ No password needed (most secure)
- ✅ Works with 2FA enabled accounts
- ✅ Provider handles security
- ✅ Refresh tokens last months/years
- ✅ User can revoke access anytime
- ✅ No "less secure apps" warning

### Cons
- ❌ Requires OAuth app registration (Google Cloud Console / Azure Portal)
- ❌ Initial setup is complex
- ❌ Token refresh logic needed
- ❌ Google verification process for production apps

### Implementation
```typescript
// Google OAuth flow
const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?
  client_id=${GOOGLE_CLIENT_ID}&
  redirect_uri=${GOOGLE_REDIRECT_URI}&
  response_type=code&
  scope=https://www.googleapis.com/auth/gmail.send
   https://www.googleapis.com/auth/userinfo.profile`;

// After user consents, exchange code for tokens
const tokens = await oauth2Client.getToken(code);
// Store tokens.accessToken and tokens.refreshToken
```

### Libraries
- `googleapis` (npm) - Official Google API client
- `@microsoft/microsoft-graph-client` (npm) - Microsoft Graph API

---

## Method 2: SMTP with App Passwords

### How it works
- User generates "App Password" in their email provider
- User enters email + app password in LeadFlowX
- App sends emails via SMTP using those credentials

### Providers
- **Gmail** - Requires App Password (not regular password)
- **Outlook** - Requires App Password
- **Yahoo** - Requires App Password
- **Custom SMTP** - Any SMTP server

### Pros
- ✅ Simple to implement
- ✅ Works with any SMTP server
- ✅ No OAuth setup needed
- ✅ User controls the password

### Cons
- ❌ User must enable "Less secure apps" or generate App Password
- ❌ Doesn't work with 2FA unless using App Password
- ❌ Password stored (even if encrypted, still a risk)
- ❌ Some providers block automated SMTP
-  Rate limits are strict (Gmail: 500/day, Outlook: 300/day)

### Implementation
```typescript
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.GMAIL_SMTP_USER,
    pass: process.env.GMAIL_SMTP_PASS, // App Password, not regular password
  },
});

await transporter.sendMail({
  from: 'you@gmail.com',
  to: 'lead@company.com',
  subject: 'Quick idea',
  html: emailHtml,
});
```

### Libraries
- `nodemailer` (npm) - Most popular Node.js email library
- `@aws-sdk/client-ses` - Amazon SES (if using AWS)

---

## Method 3: Email Service APIs (Best for Production)

### How it works
- Use a dedicated email sending service
- API key authentication
- High deliverability, built-in analytics

### Providers
- **SendGrid** - 100 emails/day free, then $20/month for 50k
- **Mailgun** - 5,000 emails/month free
- **AWS SES** - 62,000 emails/month free (from EC2)
- **Postmark** - 100 emails/month free
- **Resend** - 3,000 emails/month free, developer-friendly

### Pros
- ✅ Highest deliverability
- ✅ Built-in analytics (opens, clicks, bounces)
- ✅ No rate limit issues
- ✅ Dedicated IP options
- ✅ Easy API integration
- ✅ Handles unsubscribes automatically

### Cons
-  Costs money at scale
- ❌ Another service to manage
- ❌ Domain verification required (SPF, DKIM, DMARC)

### Implementation
```typescript
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

await resend.emails.send({
  from: 'you@yourdomain.com',
  to: 'lead@company.com',
  subject: 'Quick idea',
  html: emailHtml,
});
```

---

## Method 4: Browser Automation (Not Recommended)

### How it works
- Use Puppeteer/Playwright to automate Gmail web interface
- Log in with user credentials
- Compose and send emails via the web UI

### Pros
- ✅ No API limits (uses user's quota)
- ✅ Works with any email provider

### Cons
- ❌ Violates Gmail ToS (account can be banned)
- ❌ Fragile (breaks when UI changes)
- ❌ Requires storing user password
- ❌ CAPTCHAs and bot detection
- ❌ Slow and unreliable

---

## Recommendation for LeadFlowX

### For MVP / Testing
**Use SMTP with App Passwords**
- Quick to implement
- Users can test with their own Gmail
- No OAuth setup needed

### For Production
**Use OAuth 2.0 + Email Service API**
- OAuth for user connection (secure, no passwords)
- SendGrid/Resend for actual sending (high deliverability)
- Fallback to SMTP for users who don't want OAuth

### Implementation Priority
1. **Phase 1**: SMTP with App Passwords (quick win)
2. **Phase 2**: Google OAuth (most users have Gmail)
3. **Phase 3**: Microsoft OAuth (enterprise users)
4. **Phase 4**: SendGrid/Resend integration (production scale)

---

## Security Considerations

### Token/Password Storage
- Never store plain text passwords
- Use encryption at rest (AES-256)
- Store OAuth tokens in encrypted database fields
- Implement token refresh logic

### Permissions
- Request minimum required scopes
- Google: `gmail.send` only (not `gmail.modify` or `gmail.readonly`)
- Microsoft: `Mail.Send` only

### Rate Limiting
- Gmail: 500 emails/day (SMTP), 2,000/day (OAuth)
- Outlook: 300 emails/day
- SendGrid: depends on plan
- Implement queue system to respect limits

### Unsubscribe Handling
- Include unsubscribe link in every email
- Honor unsubscribe requests immediately
- Maintain suppression list

---

## Setup Guides

### Google OAuth Setup
1. Go to https://console.cloud.google.com/
2. Create a new project
3. Enable Gmail API
4. Create OAuth 2.0 credentials (Web application)
5. Add redirect URI: `http://localhost:3000/api/auth/google/callback`
6. Download client ID and secret
7. Add to .env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

### Gmail App Password Setup
1. Go to https://myaccount.google.com/security
2. Enable 2-Step Verification (required for App Passwords)
3. Go to https://myaccount.google.com/apppasswords
4. Create app password for "Mail"
5. Copy the 16-character password
6. Add to .env: `GMAIL_SMTP_USER`, `GMAIL_SMTP_PASS`

### Microsoft OAuth Setup
1. Go to https://portal.azure.com/#blade/Microsoft_AAD_RegisteredApps
2. Register a new application
3. Add redirect URI: `http://localhost:3000/api/auth/microsoft/callback`
4. Add Microsoft Graph permissions: `Mail.Send`, `User.Read`
5. Create client secret
6. Add to .env: `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT`
