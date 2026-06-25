# Make.com MCP Integration - Quick Start

## What You Need to Do (5 Minutes)

### Step 1: Generate Make.com MCP Token (2 minutes)

1. Go to **https://eu1.make.com** (or your Make.com zone)
2. Click your **profile icon** (top right corner)
3. Select **"MCP Tokens"** from the dropdown menu
4. Click **"Create Token"** button
5. Fill in:
   - **Name:** `LeadFlowX`
   - **Scopes:** Check these boxes:
     - ✅ `scenarios:run`
     - ✅ `scenarios:read`
     - ✅ `webhooks:read`
     - ✅ `webhooks:write`
     - ✅ `datastores:read`
     - ✅ `datastores:write`
6. Click **"Create"**
7. **Copy the token** (it looks like: `abc123def456...`)

### Step 2: Add Token to .env (30 seconds)

Open `leadflowx-app/.env` and find this section:

```env
# Make.com MCP Integration
MAKE_ZONE=eu1.make.com
MAKE_MCP_TOKEN=""
MAKE_MCP_URL=https://eu1.make.com/mcp/stateless
```

Replace the empty quotes with your token:

```env
MAKE_MCP_TOKEN="abc123def456..."
```

### Step 3: Test the Connection (1 minute)

Run this command:

```bash
cd leadflowx-app
npx tsx scripts/test-make-mcp.ts
```

You should see:

```
✅ Connection successful! Found X tools:

  1. run_scenario
  2. list_scenarios
  3. ...

✅ All tests passed!
```

### Step 4: Configure Qwen Code MCP (2 minutes)

Add this to your Qwen Code MCP configuration (`~/.qwen/settings.json`):

```json
{
  "mcpServers": {
    "make": {
      "url": "https://eu1.make.com/mcp/stateless",
      "headers": {
        "Authorization": "Bearer your-token-here"
      }
    }
  }
}
```

Replace `your-token-here` with your actual MCP token.

---

## What This Enables

Once connected, I (the AI) can:

### ✅ Run Make.com Scenarios Directly
```
You: "Run the lead enrichment scenario for this lead"
AI:  → Calls Make.com MCP → Runs scenario → Returns results
```

### ✅ Manage Webhooks
```
You: "Create a webhook for new leads"
AI:  → Creates webhook in Make.com → Returns URL
```

### ✅ Access Data Stores
```
You: "Save this lead data to Make.com"
AI:  → Writes to Make.com data store
```

### ✅ Monitor Scenarios
```
You: "Check if the enrichment scenario finished"
AI:  → Checks scenario status → Returns results
```

---

## Current Status

### ✅ Already Working
- LeadFlowX webhook endpoint: `POST /api/webhooks/lead`
- Make.com webhook integration (manual setup)
- AI agents (enrichment, scoring, outreach)
- Modal crawler service (deployed)
- SMTP email system

### ⏳ Needs Your Action
1. Generate Make.com MCP token (Step 1 above)
2. Add token to `.env` (Step 2 above)
3. Test connection (Step 3 above)
4. Configure Qwen Code MCP (Step 4 above)

### 🎯 After Setup
- AI can run Make.com scenarios automatically
- No more manual webhook configuration
- Direct integration between AI and Make.com
- Automated lead processing end-to-end

---

## Webhook Status

### Your LeadFlowX Webhook
- **Endpoint:** `POST /api/webhooks/lead`
- **Status:** ✅ Active and listening
- **Accepts:** JSON with lead data (name, email, company, etc.)
- **Documentation:** `docs/WEBHOOK_FIELDS.md`

### Make.com → LeadFlowX Flow
```
Make.com Scenario
    ↓ (HTTP Module)
POST https://your-domain.com/api/webhooks/lead
    ↓
LeadFlowX creates lead in database
    ↓
AI agents process lead automatically
```

### LeadFlowX → Make.com Flow (After MCP Setup)
```
Lead arrives at LeadFlowX
    ↓
AI agent detects new lead
    ↓
AI calls Make.com MCP to run scenario
    ↓
Make.com processes lead (enrichment, scoring, etc.)
    ↓
Results returned to AI agent
    ↓
AI stores results in database
```

---

## Troubleshooting

### "Token is missing" error
```bash
# Check .env file
cat leadflowx-app/.env | grep MAKE_MCP_TOKEN

# Should show:
MAKE_MCP_TOKEN="your-token-here"
```

### "Authentication failed" error
- Token might be expired → Generate new token
- Token might have extra spaces → Remove spaces
- Wrong Make.com zone → Check MAKE_ZONE in .env

### "Connection refused" error
- Check internet connection
- Verify MAKE_ZONE is correct (eu1, eu2, us1, us2)
- Check firewall/proxy settings

### "Tool not found" error
- Some tools require paid Make.com plans
- Check scope permissions in MCP token
- Verify tool name spelling

---

## Next Steps After Setup

1. **Create Make.com Scenarios:**
   - Lead enrichment scenario
   - Intent scoring scenario
   - Outreach email scenario

2. **Update AI Agent:**
   - Integrate Make.com MCP calls
   - Automate scenario execution
   - Handle async results

3. **Test End-to-End:**
   - Send test lead via webhook
   - Watch AI trigger Make.com scenario
   - Verify results stored in database

---

## Resources

- **Setup Guide:** `docs/MAKE_COM_MCP_SETUP.md` (detailed)
- **Make.com MCP Docs:** https://developers.make.com/mcp-server
- **Make.com Skills:** https://skills.make.com/
- **Test Script:** `scripts/test-make-mcp.ts`
- **Webhook Docs:** `docs/WEBHOOK_FIELDS.md`

---

## Summary

**You need to:**
1. Generate MCP token in Make.com (2 min)
2. Add token to `.env` (30 sec)
3. Test connection (1 min)
4. Configure Qwen Code MCP (2 min)

**Total time:** ~5 minutes

**Result:** AI can directly control Make.com automation 🎉
