import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

const MAKE_MCP_URL = process.env.MAKE_MCP_URL || 'https://eu1.make.com/mcp/stateless';
const MAKE_MCP_TOKEN = process.env.MAKE_MCP_TOKEN || '';

async function callMakeTool(name: string, args: any = {}) {
  const res = await fetch(MAKE_MCP_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${MAKE_MCP_TOKEN}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });

  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    const match = text.match(/data:\s*(\{[\s\S]*?\})\s*(?:\n\n|$)/);
    if (match) data = JSON.parse(match[1]);
  }

  const content = data?.result?.content || [];
  const textContent = content.find((c: any) => c.type === 'text');
  return textContent?.text || JSON.stringify(data, null, 2);
}

async function main() {
  console.log('🔍 Fetching Make.com teams...\n');

  // First get teams
  const teamsResult = await callMakeTool('teams_list', {});
  console.log('Teams:', teamsResult);

  // Parse team ID from result
  let teamId = null;
  try {
    const teamsData = JSON.parse(teamsResult);
    if (teamsData?.data?.[0]) {
      teamId = teamsData.data[0].id;
      console.log(`\n📋 Using team ID: ${teamId}\n`);
    }
  } catch {}

  if (!teamId) {
    console.error('Could not find team ID');
    return;
  }

  console.log('🔍 Fetching scenarios...\n');
  const result = await callMakeTool('scenarios_list', { teamId });
  console.log(result);
}

main().catch(console.error);
