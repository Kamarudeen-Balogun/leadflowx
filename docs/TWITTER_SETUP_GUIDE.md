# Twitter/X API Setup Guide for LeadFlowX

## Overview
This guide explains how to set up Twitter/X API credentials for LeadFlowX to enable follower import and hashtag monitoring.

## Prerequisites
- Twitter/X account
- Access to https://developer.twitter.com/

## Step 1: Create a Twitter Developer Account

1. Go to https://developer.twitter.com/
2. Click **"Apply for a developer account"**
3. Fill out the application form:
   - **Account Purpose**: Explain your use case - "Lead generation for B2B businesses"
   - **App Type**: Web App, Automated App or Bot
   - **API Usage**: "I will use Twitter API to import followers and monitor hashtags for potential leads"
4. Wait for approval (usually 1-2 business days)

## Step 2: Create a Project & App

1. Once approved, go to https://developer.twitter.com/en/portal/dashboard
2. Click **"Create Project"** → **"Create a new project"**
3. Fill in:
   - **Project Name**: LeadFlowX
   - **Project Description**: AI-powered B2B lead generation platform
   - **Project Usage**: "I will use Twitter API to import followers and monitor hashtags for potential leads"
4. Click **"Create Project"**

## Step 3: Create an App

1. In your project, click **"Create App"**
2. Fill in:
   - **App Name**: LeadFlowX
   - **App Description**: B2B lead generation platform
   - **Website URL**: `https://leadflowx-neon.vercel.app`
   - **Callback URL**: See Step 4 for exact format
   - **Usage Description**: "Import Twitter followers as leads in our CRM"
3. Click **"Create"**

## Step 4: Configure Callback URL (IMPORTANT)

The callback URL must be configured **exactly** as follows in the Twitter Developer Portal:

### For Production (Vercel):
```
https://leadflowx-neon.vercel.app/api/auth/twitter/callback
```

### For Local Development:
```
http://localhost:3000/api/auth/twitter/callback
```

**Tip:** You can add BOTH URLs in Twitter Developer Portal - just add them as separate callback URIs. This lets you test locally and use production.

### ⚠️ Common Issues:

1. **"Only valid https url are allowed" error:**
   - Make sure there's **no trailing slash** at the end
   - The URL must start with `https://` (not `http://` for production)
   - No spaces or special characters
   - Must match exactly: `https://leadflowx-neon.vercel.app/api/auth/twitter/callback`

2. **How to add the callback URL:**
   - Go to your app in Twitter Developer Portal
   - Click **"Settings"** → **"User authentication settings"**
   - Click **"Set up"** under OAuth 2.0
   - **Type of App**: Web App, Automated App or Bot
   - **Callback URI**: Paste the exact URL above
   - **Website URL**: `https://leadflowx-neon.vercel.app`
   - Click **"Save"**

3. **Multiple environments:**
   - You can add multiple callback URLs for different environments
   - Add both production and localhost URLs if you develop locally

## Step 4: Get Your Credentials (IMPORTANT: Use OAuth 2.0 Credentials)

1. Go to your app in the Twitter Developer Portal
2. Click **"Settings"** → Scroll down to **"User authentication settings"**
3. Click **"Set up"** under OAuth 2.0
4. After setting up, go to **"Keys and tokens"** tab
5. Under **"OAuth 2.0 Client ID and Client Secret"** section, copy:
   - **Client ID** → `TWITTER_CLIENT_ID`
   - **Client Secret** → `TWITTER_CLIENT_SECRET`

### ⚠️ Important: Use OAuth 2.0 Credentials, NOT Consumer Keys!

Twitter API has two types of credentials:
- **Consumer Keys** (API Key + API Secret) - These are for OAuth 1.0a, NOT what we need
- **Bearer Token** - This is for app-only authentication (reading public data without a user). NOT needed for LeadFlowX
- **OAuth 2.0 Client ID + Client Secret** - This is what LeadFlowX uses

Make sure you copy from the **"OAuth 2.0 Client ID and Client Secret"** section, NOT the "Consumer Keys" section.

**You do NOT need the Bearer Token** - it's only for app-only requests like searching public tweets. LeadFlowX needs user context (to import followers, post tweets on behalf of users), so we use OAuth 2.0 with Client ID/Secret.

## Step 5: Add to `.env`

Add these to your `.env` file:

```env
TWITTER_CLIENT_ID=your_client_id_here
TWITTER_CLIENT_SECRET=your_client_secret_here
TWITTER_REDIRECT_URI=https://leadflowx-neon.vercel.app/api/auth/twitter/callback
```

## Step 6: Set Permissions

1. In your app settings, go to **"User authentication settings"**
2. Set **"Type of App"** to **"Web App, Automated App or Bot"**
3. Add redirect URI: `https://leadflowx-neon.vercel.app/api/auth/twitter/callback`
4. Set permissions:
   - **Read** (for follower import only)
   - **Read and Write** (for auto-engagement - posting tweets, following users)

## Step 7: Configure Google Cloud Console

1. Go to https://console.cloud.google.com/apis/credentials/consent
2. Add your domain as an **Authorized domain**: `leadflowx-neon.vercel.app`
3. Upload your app logo (512x512 PNG)
4. Add Privacy Policy and Terms of Service URLs

## API Endpoints

Once credentials are set up, the following endpoints will be available:

- `GET /api/auth/twitter/connect` - Generate OAuth URL
- `GET /api/auth/twitter/callback` - OAuth callback handler
- `GET /api/twitter/connections` - Fetch followers
- `POST /api/twitter/connections` - Import followers as leads

## OAuth Scopes

- `tweet.read` - Read tweets
- `tweet.write` - Post tweets (if Write access granted)
- `users.read` - Read user profile
- `follows.read` - Read followers
- `follows.write` - Follow users (if Write access granted)
- `offline.access` - Refresh tokens

## Testing

1. Go to Settings page
2. Click "Connect Twitter/X"
3. Authorize with your Twitter account
4. View your followers
5. Click "Import All" to import followers as leads

## Troubleshooting

**"Invalid redirect URI" error:**
- Make sure the redirect URI in Twitter Developer Portal matches exactly: `https://leadflowx-neon.vercel.app/api/auth/twitter/callback`

**"App not verified" error:**
- Add your domain to Google Cloud Console Authorized domains
- Submit for verification if using production domain

**"Rate limit exceeded" error:**
- Twitter API has rate limits. Wait 15 minutes and try again.
- Consider upgrading to Twitter API Premium for higher limits