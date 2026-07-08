#!/usr/bin/env npx tsx
/**
 * Test Make.com MCP Connection
 *
 * Run: npx tsx scripts/test-make-mcp.ts
 *
 * This script tests the connection to Make.com MCP server
 * and lists available tools.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

const MAKE_MCP_URL = process.env.MAKE_MCP_URL || 'https://eu1.make.com/mcp/stateless';
const MAKE_MCP_TOKEN = process.env.MAKE_MCP_TOKEN || '';

async function testConnection() {
  console.log('🔍 Testing Make.com MCP Connection...\n');
  console.log(`URL: ${MAKE_MCP_URL}`);
  console.log(`Token: ${MAKE_MCP_TOKEN ? '✓ Set' : '✗ Missing'}\n`);

  if (!MAKE_MCP_TOKEN) {
    console.error('❌ MAKE_MCP_TOKEN is not set in .env');
    console.error('\n📋 Setup Instructions:');
    console.error('1. Go to https://eu1.make.com (or your Make.com zone)');
    console.error('2. Click profile icon → MCP Tokens');
    console.error('3. Create token with scopes: scenarios:run, scenarios:read, webhooks:read');
    console.error('4. Copy token to .env: MAKE_MCP_TOKEN=your-token-here');
    process.exit(1);
  }

  try {
    // Test 1: List available tools
    console.log('📡 Requesting available tools...\n');

    const response = await fetch(MAKE_MCP_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${MAKE_MCP_TOKEN}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ HTTP ${response.status}: ${errorText}`);

      if (response.status === 401) {
        console.error('\n💡 Authentication failed. Check:');
        console.error('   - Token is correct (no extra spaces)');
        console.error('   - Token hasn\'t expired');
        console.error('   - MAKE_ZONE matches your Make.com region');
      } else if (response.status === 404) {
        console.error('\n💡 Endpoint not found. Check:');
        console.error('   - MAKE_ZONE is correct (eu1, eu2, us1, us2)');
        console.error('   - URL format: https://{zone}/mcp/stateless');
      }

      process.exit(1);
    }

    const responseText = await response.text();
    
    // Parse SSE format: "event: message\ndata: {...}\n\n"
    let data: any;
    try {
      // Try direct JSON first
      data = JSON.parse(responseText);
    } catch {
      // Parse SSE format
      const dataMatch = responseText.match(/data:\s*(\{[\s\S]*?\})\s*(?:\n\n|$)/);
      if (dataMatch) {
        data = JSON.parse(dataMatch[1]);
      } else {
        throw new Error(`Unexpected response format: ${responseText.slice(0, 200)}`);
      }
    }

    if (data.error) {
      console.error(`❌ MCP Error: ${data.error.message}`);
      process.exit(1);
    }

    const tools = data.result?.tools || [];
    console.log(`✅ Connection successful! Found ${tools.length} tools:\n`);

    tools.forEach((tool: any, index: number) => {
      console.log(`  ${index + 1}. ${tool.name}`);
      console.log(`     ${tool.description?.slice(0, 100)}...`);
      console.log('');
    });

    // Test 2: List scenarios (if available)
    const hasScenarioTool = tools.some((t: any) => t.name.includes('scenario'));
    if (hasScenarioTool) {
      console.log('🎬 Fetching scenarios...\n');

      const scenarioResponse = await fetch(MAKE_MCP_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${MAKE_MCP_TOKEN}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'list_scenarios',
            arguments: {},
          },
        }),
      });

      if (scenarioResponse.ok) {
        const scenarioText = await scenarioResponse.text();
        let scenarioData: any;
        try {
          scenarioData = JSON.parse(scenarioText);
        } catch {
          const dataMatch = scenarioText.match(/data:\s*(\{[\s\S]*?\})\s*(?:\n\n|$)/);
          if (dataMatch) {
            scenarioData = JSON.parse(dataMatch[1]);
          }
        }
        
        const scenarios = scenarioData?.result?.content || [];
        console.log(` Found ${scenarios.length} scenarios\n`);

        scenarios.slice(0, 5).forEach((scenario: any, index: number) => {
          console.log(`  ${index + 1}. ${scenario.name || 'Unnamed'}`);
          console.log(`     Status: ${scenario.status || 'unknown'}`);
          console.log('');
        });
      }
    }

    console.log('✅ All tests passed!\n');
    console.log('📋 Next Steps:');
    console.log('   1. Create Make.com scenarios for lead automation');
    console.log('   2. Update AI agent to use Make.com MCP');
    console.log('   3. Test end-to-end lead flow');

  } catch (error: any) {
    console.error(`❌ Connection failed: ${error.message}`);
    console.error('\n💡 Troubleshooting:');
    console.error('   - Check internet connection');
    console.error('   - Verify MAKE_ZONE is correct');
    console.error('   - Check firewall/proxy settings');
    process.exit(1);
  }
}

testConnection();
