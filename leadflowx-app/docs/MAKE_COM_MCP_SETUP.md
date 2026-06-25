# Make.com MCP Integration Setup Guide

## Overview

This guide shows you how to connect Make.com's MCP server to LeadFlowX. Once connected, the AI agents can directly run Make.com scenarios, manage webhooks, and automate lead processing without manual intervention.

## What You Need to Do

### Step 1: Generate Make.com MCP Token

1. Go to https://eu1.make.com (or your Make.com zone)
2. Click your profile icon (top right)
3. Select **"MCP Tokens"** from the menu
4. Click **"Create Token"**
5. Give it a name: `LeadFlowX`
6. Select these scopes (permissions):
   - ✅ `scenarios:run` - Run automation scenarios
   - ✅ `scenarios:read` - Read scenario details and results
   - ✅ `webhooks:read` - View webhook configurations
   - ✅ `webhooks:write` - Create/update webhooks
   - ✅ `datastores:read` - Access data stores
   - ✅ `datastores:write` - Write to data stores
7. Click **"Create"**
8. **Copy the token** - you'll need it in Step 2

### Step 2: Add Credentials to .env

Open `leadflowx-app/.env` and add these lines:

```env
# Make.com MCP Integration
MAKE_ZONE=eu1.make.com
MAKE_MCP_TOKEN=your-token-here
MAKE_MCP_URL=https://eu1.make.com/mcp/stateless
```

Replace:
- `eu1.make.com` with your Make.com zone (eu1, eu2, us1, us2, etc.)
- `your-token-here` with the MCP token you copied in Step 1

### Step 3: Configure MCP Server in Qwen Code

Add this to your Qwen Code MCP configuration (usually in `~/.qwen/settings.json` or project settings):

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

Or if using the command-line proxy method:

```json
{
  "mcpServers": {
    "make": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://eu1.make.com/mcp/u/your-token-here/sse"
      ]
    }
  }
}
```

### Step 4: Test the Connection

Run this command to test the connection:

```bash
curl -X POST https://eu1.make.com/mcp/stateless \
  -H "Authorization: Bearer your-token-here" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

You should see a list of available Make.com tools.

---

## What This Enables

Once connected, the AI agents can:

### 1. Run Make.com Scenarios Directly
```
AI Agent → Run "Lead Enrichment" scenario → Make.com processes lead → Results returned to AI
```

### 2. Manage Webhooks
- Create new webhooks for lead capture
- Update webhook URLs when deploying
- Monitor webhook activity

### 3. Access Data Stores
- Read lead data from Make.com data stores
- Write enrichment results back to data stores
- Sync data between LeadFlowX and Make.com

### 4. Monitor Scenarios
- Check scenario run status
- Retrieve execution results
- Handle timeouts and async executions

---

## How LeadFlowX Uses Make.com MCP

### Current Flow (Without MCP)
```
Webhook → LeadFlowX API → Database → Manual Make.com trigger
```

### New Flow (With MCP)
```
Webhook → LeadFlowX API → AI Agent → Make.com MCP → Run Scenario → Results → Database
```

### Example: Lead Enrichment

1. Lead arrives via webhook
2. AI agent detects new lead
3. AI calls Make.com MCP to run "Enrich Lead" scenario
4. Make.com scrapes website, LinkedIn, etc.
5. Results returned to AI agent
6. AI stores enrichment in database
7. Lead moves to next pipeline stage

---

## Available Make.com MCP Tools

### Scenario Run Tools (All Plans)
- `run_scenario` - Execute a scenario with parameters
- `get_scenario_result` - Retrieve results from async execution

### Management Tools (Paid Plans Only)
- `list_scenarios` - List all scenarios
- `get_scenario` - Get scenario details
- `update_scenario` - Modify scenario settings
- `list_webhooks` - List webhook endpoints
- `create_webhook` - Create new webhook
- `update_webhook` - Update webhook configuration
- `list_datastores` - List data stores
- `read_datastore` - Read from data store
- `write_datastore` - Write to data store
- `list_teams` - List team members
- `list_organizations` - List organizations

---

## Webhook Integration

Your LeadFlowX webhook is already set up at:
```
POST /api/webhooks/lead
```

To connect Make.com to this webhook:

1. In Make.com, create a new scenario
2. Add **"Webhooks"** module → **"Custom Webhook"**
3. Copy the webhook URL from Make.com
4. Add it to your `.env`:
   ```env
   MAKE_WEBHOOK_URL=https://hook.eu1.make.com/your-webhook-id
   ```
5. In Make.com scenario, add HTTP module:
   - URL: `https://your-domain.com/api/webhooks/lead`
   - Method: POST
   - Body: Map fields from your trigger

---

## Troubleshooting

### "Invalid token" error
- Check that the token is copied correctly (no extra spaces)
- Verify the token hasn't expired
- Regenerate the token if needed

### "Connection refused" error
- Check your Make.com zone (eu1, eu2, us1, us2)
- Verify the URL format is correct
- Check firewall/proxy settings

### "Tool not found" error
- Verify the scope permissions in your MCP token
- Some tools require paid plans
- Check the tool name spelling

### Timeout errors
- Scenario run timeout: 25s (OAuth) or 40s (MCP token)
- For long scenarios, use async execution
- Retrieve results later using `get_scenario_result`

---

## Next Steps

1. ✅ Generate MCP token in Make.com
2. ✅ Add credentials to `.env`
3. ✅ Configure MCP in Qwen Code
4. ✅ Test connection with curl
5. ⏳ Create Make.com scenarios for lead automation
6. ⏳ Update AI agent to use Make.com MCP
7. ⏳ Test end-to-end lead flow

---

## Security Notes

- **Never commit MCP tokens to git** - they're in `.env` which is gitignored
- **Use minimum required scopes** - only grant permissions you need
- **Rotate tokens regularly** - regenerate every 90 days
- **Monitor usage** - check Make.com dashboard for unusual activity
- **Use environment-specific tokens** - separate tokens for dev/production

---

## Resources

- Make.com MCP Docs: https://developers.make.com/mcp-server
- Make.com Skills: https://skills.make.com/
- MCP Protocol: https://modelcontextprotocol.io/
- LeadFlowX Webhook Docs: `docs/WEBHOOK_FIELDS.md`
