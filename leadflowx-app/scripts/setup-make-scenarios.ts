import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

const MAKE_MCP_URL = process.env.MAKE_MCP_URL || 'https://eu1.make.com/mcp/stateless';
const MAKE_MCP_TOKEN = process.env.MAKE_MCP_TOKEN || '';
const TEAM_ID = 2023683;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://chip-chaplain-tapeless.ngrok-free.dev';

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
  try { data = JSON.parse(text); } catch {
    const match = text.match(/data:\s*(\{[\s\S]*?\})\s*(?:\n\n|$)/);
    if (match) data = JSON.parse(match[1]);
  }
  const content = data?.result?.content || [];
  const textContent = content.find((c: any) => c.type === 'text');
  return textContent?.text || JSON.stringify(data, null, 2);
}

// Full field list for both scenarios
const ALL_FIELDS = [
  { name: "name", type: "text" },
  { name: "email", type: "text" },
  { name: "company", type: "text" },
  { name: "phone", type: "text" },
  { name: "title", type: "text" },
  { name: "source", type: "text" },
  { name: "linkedin", type: "text" },
  { name: "location", type: "text" },
  { name: "campaignId", type: "text" },
  { name: "companyWebsite", type: "text" },
  { name: "bio", type: "text" },
  { name: "notes", type: "text" },
  { name: "industry", type: "text" },
  { name: "companySize", type: "text" },
  { name: "interests", type: "text" },
];

function buildVariables(prefix: string) {
  return ALL_FIELDS.map(f => ({ name: f.name, value: `{{${prefix}.${f.name}}}` }));
}

function buildBodyContent(prefix: string) {
  const obj: Record<string, string> = {};
  for (const f of ALL_FIELDS) {
    obj[f.name] = `{{${prefix}.${f.name}}}`;
  }
  return obj;
}

const webhookInterface = ALL_FIELDS;

async function main() {
  // =============================================
  // SCENARIO 1: Lead Capture (Webhook)
  // =============================================
  console.log('=== Updating Scenario 1: Lead Capture ===\n');
  await callMakeTool('scenarios_deactivate', { teamId: TEAM_ID, scenarioId: 6332798 });

  const s1 = {
    flow: [
      {
        id: 1, module: "gateway:CustomWebHook", version: 1, mapper: {},
        parameters: { hook: 3294812, maxResults: 1 },
        metadata: {
          designer: { x: 0, y: 0, name: "New Lead Inbound (Webhook)" },
          interface: webhookInterface,
          parameters: [
            { name: "hook", type: "hook:gateway-webhook", label: "Webhook", required: true },
            { name: "maxResults", type: "number", label: "Maximum number of results" },
          ],
        },
      },
      {
        id: 2, module: "util:SetVariables", version: 1,
        mapper: { scope: "roundtrip", variables: buildVariables("1") },
        parameters: {},
        metadata: {
          designer: { x: 250, y: 0, name: "Map Lead Fields" },
          interface: ALL_FIELDS.map(f => ({ name: f.name, type: "any" })),
        },
      },
      {
        id: 3, module: "http:MakeRequest", version: 4,
        mapper: {
          url: `${APP_URL}/api/webhooks/lead`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json", inputMethod: "dataStructure",
          bodyDataStructure: 470201,
          dataStructureBodyContent: buildBodyContent("2"),
          parseResponse: true, allowRedirects: true, stopOnHttpError: true,
          shareCookies: false, requestCompressedContent: true,
        },
        parameters: { authenticationType: "noAuth", tlsType: "" },
        metadata: { designer: { x: 500, y: 0, name: "Create Lead in LeadFlowX" } },
      },
      {
        id: 4, module: "http:MakeRequest", version: 4,
        mapper: {
          url: `${APP_URL}/api/agents/pipeline`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json", inputMethod: "dataStructure",
          bodyDataStructure: 470238,
          dataStructureBodyContent: {
            leadId: "{{3.data.leadId}}",
            companyWebsite: "{{2.companyWebsite}}",
          },
          parseResponse: true, allowRedirects: true, stopOnHttpError: false,
          shareCookies: false, requestCompressedContent: true,
        },
        parameters: { authenticationType: "noAuth", tlsType: "" },
        metadata: { designer: { x: 750, y: 0, name: "Run AI Pipeline (Enrich → Score → Draft)" } },
      },
    ],
    name: "Lead Capture",
    metadata: {
      instant: true, version: 1, designer: { orphans: [] },
      scenario: { dlq: false, slots: null, dataloss: false, maxErrors: 3, autoCommit: true, roundtrips: 1, sequential: false, confidential: false, freshVariables: false, autoCommitTriggerLast: true },
    },
    scheduling: { type: "immediately", maximum_runs_per_minute: 100 },
    interface: { input: [], output: [] },
  };

  const s1r = await callMakeTool('scenarios_update', { teamId: TEAM_ID, scenarioId: 6332798, blueprint: s1 });
  console.log(`S1: invalid=${s1r.isinvalid}`);
  await callMakeTool('scenarios_activate', { teamId: TEAM_ID, scenarioId: 6332798 });
  console.log('S1: activated\n');

  // =============================================
  // SCENARIO 2: Lead Prospector (Schedule)
  // =============================================
  console.log('=== Updating Scenario 2: Lead Prospector ===\n');
  await callMakeTool('scenarios_deactivate', { teamId: TEAM_ID, scenarioId: 6333347 });

  const s2 = {
    flow: [
      {
        id: 1, module: "gateway:CustomWebHook", version: 1, mapper: {},
        parameters: { hook: 3295016, maxResults: 1 },
        metadata: {
          designer: { x: 0, y: 0, name: "Lead Source (change to Schedule)" },
          interface: webhookInterface,
          parameters: [
            { name: "hook", type: "hook:gateway-webhook", label: "Webhook", required: true },
            { name: "maxResults", type: "number", label: "Maximum number of results" },
          ],
        },
      },
      {
        id: 2, module: "util:SetVariables", version: 1,
        mapper: { scope: "roundtrip", variables: buildVariables("1") },
        parameters: {},
        metadata: {
          designer: { x: 250, y: 0, name: "Map Prospect Fields" },
          interface: ALL_FIELDS.map(f => ({ name: f.name, type: "any" })),
        },
      },
      {
        id: 3, module: "http:MakeRequest", version: 4,
        mapper: {
          url: `${APP_URL}/api/webhooks/lead`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json", inputMethod: "dataStructure",
          bodyDataStructure: 470201,
          dataStructureBodyContent: buildBodyContent("2"),
          parseResponse: true, allowRedirects: true, stopOnHttpError: true,
          shareCookies: false, requestCompressedContent: true,
        },
        parameters: { authenticationType: "noAuth", tlsType: "" },
        metadata: { designer: { x: 500, y: 0, name: "Create Prospect in LeadFlowX" } },
      },
      {
        id: 4, module: "http:MakeRequest", version: 4,
        mapper: {
          url: `${APP_URL}/api/agents/pipeline`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json", inputMethod: "dataStructure",
          bodyDataStructure: 470238,
          dataStructureBodyContent: {
            leadId: "{{3.data.leadId}}",
            companyWebsite: "{{2.companyWebsite}}",
          },
          parseResponse: true, allowRedirects: true, stopOnHttpError: false,
          shareCookies: false, requestCompressedContent: true,
        },
        parameters: { authenticationType: "noAuth", tlsType: "" },
        metadata: { designer: { x: 750, y: 0, name: "Run AI Pipeline (Enrich → Score → Draft)" } },
      },
    ],
    name: "Lead Prospector",
    metadata: {
      instant: true, version: 1, designer: { orphans: [] },
      scenario: { dlq: false, slots: null, dataloss: false, maxErrors: 3, autoCommit: true, roundtrips: 1, sequential: false, confidential: false, freshVariables: false, autoCommitTriggerLast: true },
    },
    scheduling: { type: "immediately", maximum_runs_per_minute: 100 },
    interface: { input: [], output: [] },
  };

  const s2r = await callMakeTool('scenarios_update', { teamId: TEAM_ID, scenarioId: 6333347, blueprint: s2 });
  console.log(`S2: invalid=${s2r.isinvalid}`);
  await callMakeTool('scenarios_activate', { teamId: TEAM_ID, scenarioId: 6333347 });
  console.log('S2: activated\n');

  // Final status
  console.log('=== FINAL STATUS ===\n');
  const list = await callMakeTool('scenarios_list', { teamId: TEAM_ID });
  try {
    const scenarios = JSON.parse(list);
    for (const s of scenarios) {
      console.log(`${s.name} (ID: ${s.id})`);
      console.log(`  Active: ${s.isActive} | Invalid: ${s.isinvalid}`);
      console.log(`  Modules: ${s.usedModules?.map((m: any) => m.moduleName).join(' → ')}`);
      console.log('');
    }
  } catch {}
}

main().catch(console.error);
