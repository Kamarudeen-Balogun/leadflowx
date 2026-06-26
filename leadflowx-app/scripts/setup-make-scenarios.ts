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

// ─── Source Definitions ─────────────────────────────────────────────────────
// Each source defines its webhook fields (what Make.com receives from the
// external platform) and the source ID that gets passed to LeadFlowX for
// normalization.

interface SourceScenario {
  sourceId: string;
  label: string;
  scenarioId: number;
  hookId: number;
  webhookFields: { name: string; type: string }[];
}

const SOURCES: SourceScenario[] = [
  {
    sourceId: 'FACEBOOK_ADS',
    label: 'Facebook / Instagram Ads',
    scenarioId: 6333347,
    hookId: 3295016,
    webhookFields: [
      { name: 'full_name', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'company', type: 'text' },
      { name: 'job_title', type: 'text' },
      { name: 'city', type: 'text' },
      { name: 'state', type: 'text' },
      { name: 'country', type: 'text' },
      { name: 'website', type: 'text' },
      { name: 'linkedin_url', type: 'text' },
    ],
  },
  {
    sourceId: 'GOOGLE_ADS',
    label: 'Google Ads',
    scenarioId: 0, // will be created
    hookId: 0,     // will be created
    webhookFields: [
      { name: 'full_name', type: 'text' },
      { name: 'First_Name', type: 'text' },
      { name: 'Last_Name', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'company', type: 'text' },
      { name: 'job_title', type: 'text' },
      { name: 'website', type: 'text' },
    ],
  },
  {
    sourceId: 'LINKEDIN_ADS',
    label: 'LinkedIn Ads',
    scenarioId: 0,
    hookId: 0,
    webhookFields: [
      { name: 'first_name', type: 'text' },
      { name: 'last_name', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'company', type: 'text' },
      { name: 'job_title', type: 'text' },
      { name: 'linkedin_url', type: 'text' },
      { name: 'website', type: 'text' },
    ],
  },
  {
    sourceId: 'CHAT_WIDGET',
    label: 'Chat Widget (Intercom/Drift/Tawk)',
    scenarioId: 0,
    hookId: 0,
    webhookFields: [
      { name: 'visitor_name', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'phone', type: 'text' },
      { name: 'company', type: 'text' },
      { name: 'message', type: 'text' },
      { name: 'page_url', type: 'text' },
    ],
  },
  {
    sourceId: 'EMAIL_INBOUND',
    label: 'Inbound Email',
    scenarioId: 0,
    hookId: 0,
    webhookFields: [
      { name: 'sender_name', type: 'text' },
      { name: 'sender_email', type: 'text' },
      { name: 'subject', type: 'text' },
      { name: 'body', type: 'text' },
      { name: 'from', type: 'text' },
    ],
  },
];

// ─── Build Scenario Blueprint ───────────────────────────────────────────────
// Each scenario: Webhook trigger → Set Variables (map fields) → POST to
// LeadFlowX webhook endpoint with source ID injected.

function buildScenarioBlueprint(source: SourceScenario) {
  // Field interface for the webhook trigger
  const webhookInterface = source.webhookFields;

  // Build variable mappings: map each webhook field to the output
  const variables = source.webhookFields.map(f => ({
    name: f.name,
    value: `{{1.${f.name}}}`,
  }));

  // Build the body that gets POSTed to LeadFlowX
  // Includes all mapped fields + the source identifier
  const bodyContent: Record<string, string> = { source: source.sourceId };
  for (const f of source.webhookFields) {
    bodyContent[f.name] = `{{2.${f.name}}}`;
  }

  return {
    flow: [
      {
        id: 1,
        module: "gateway:CustomWebHook",
        version: 1,
        mapper: {},
        parameters: { hook: source.hookId, maxResults: 1 },
        metadata: {
          designer: { x: 0, y: 0, name: `${source.label} Webhook` },
          interface: webhookInterface,
          parameters: [
            { name: "hook", type: "hook:gateway-webhook", label: "Webhook", required: true },
            { name: "maxResults", type: "number", label: "Maximum number of results" },
          ],
        },
      },
      {
        id: 2,
        module: "util:SetVariables",
        version: 1,
        mapper: { scope: "roundtrip", variables },
        parameters: {},
        metadata: {
          designer: { x: 250, y: 0, name: `Map ${source.label} Fields` },
          interface: source.webhookFields.map(f => ({ name: f.name, type: "any" })),
        },
      },
      {
        id: 3,
        module: "http:MakeRequest",
        version: 4,
        mapper: {
          url: `${APP_URL}/api/webhooks/lead`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json",
          inputMethod: "dataStructure",
          bodyDataStructure: 470201,
          dataStructureBodyContent: bodyContent,
          parseResponse: true,
          allowRedirects: true,
          stopOnHttpError: false,
          shareCookies: false,
          requestCompressedContent: true,
        },
        parameters: { authenticationType: "noAuth", tlsType: "" },
        metadata: {
          designer: { x: 500, y: 0, name: `Send to LeadFlowX (as ${source.sourceId})` },
        },
      },
    ],
    name: `Lead Source: ${source.label}`,
    metadata: {
      instant: true,
      version: 1,
      designer: { orphans: [] },
      scenario: {
        dlq: false, slots: null, dataloss: false, maxErrors: 3,
        autoCommit: true, roundtrips: 1, sequential: false,
        confidential: false, freshVariables: false, autoCommitTriggerLast: true,
      },
    },
    scheduling: { type: "immediately", maximum_runs_per_minute: 100 },
    interface: { input: [], output: [] },
  };
}

// ─── Scenario 1: Lead Capture (main webhook, unchanged) ─────────────────────

async function updateScenario1() {
  console.log('=== Scenario 1: Lead Capture (Main Webhook) ===\n');
  await callMakeTool('scenarios_deactivate', { teamId: TEAM_ID, scenarioId: 6332798 });

  // Standard fields for the main capture scenario (web form / generic)
  const allFields = [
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

  const variables = allFields.map(f => ({ name: f.name, value: `{{1.${f.name}}}` }));
  const bodyContent: Record<string, string> = {};
  for (const f of allFields) {
    bodyContent[f.name] = `{{2.${f.name}}}`;
  }

  const blueprint = {
    flow: [
      {
        id: 1, module: "gateway:CustomWebHook", version: 1, mapper: {},
        parameters: { hook: 3294812, maxResults: 1 },
        metadata: {
          designer: { x: 0, y: 0, name: "New Lead Inbound (Webhook)" },
          interface: allFields,
          parameters: [
            { name: "hook", type: "hook:gateway-webhook", label: "Webhook", required: true },
            { name: "maxResults", type: "number", label: "Maximum number of results" },
          ],
        },
      },
      {
        id: 2, module: "util:SetVariables", version: 1,
        mapper: { scope: "roundtrip", variables },
        parameters: {},
        metadata: {
          designer: { x: 250, y: 0, name: "Map Lead Fields" },
          interface: allFields.map(f => ({ name: f.name, type: "any" })),
        },
      },
      {
        id: 3, module: "http:MakeRequest", version: 4,
        mapper: {
          url: `${APP_URL}/api/webhooks/lead`,
          method: "post",
          headers: [{ name: "Content-Type", value: "application/json" }],
          contentType: "json",
          inputMethod: "dataStructure",
          bodyDataStructure: 470201,
          dataStructureBodyContent: bodyContent,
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
          contentType: "json",
          inputMethod: "dataStructure",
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
      scenario: {
        dlq: false, slots: null, dataloss: false, maxErrors: 3,
        autoCommit: true, roundtrips: 1, sequential: false,
        confidential: false, freshVariables: false, autoCommitTriggerLast: true,
      },
    },
    scheduling: { type: "immediately", maximum_runs_per_minute: 100 },
    interface: { input: [], output: [] },
  };

  const r = await callMakeTool('scenarios_update', { teamId: TEAM_ID, scenarioId: 6332798, blueprint });
  console.log(`S1: invalid=${r.isinvalid}`);
  await callMakeTool('scenarios_activate', { teamId: TEAM_ID, scenarioId: 6332798 });
  console.log('S1: activated\n');
}

// ─── Scenario 2+: Source-specific ingestion scenarios ───────────────────────

async function updateSourceScenarios() {
  for (const source of SOURCES) {
    console.log(`=== Source: ${source.label} (${source.sourceId}) ===\n`);

    if (source.scenarioId === 0) {
      console.log(`  ⚠ Scenario ID not set. Create this scenario manually in Make.com,`);
      console.log(`  then update the scenarioId in this script.`);
      console.log(`  Fields needed: ${source.webhookFields.map(f => f.name).join(', ')}\n`);
      continue;
    }

    await callMakeTool('scenarios_deactivate', { teamId: TEAM_ID, scenarioId: source.scenarioId });

    const blueprint = buildScenarioBlueprint(source);
    const r = await callMakeTool('scenarios_update', {
      teamId: TEAM_ID,
      scenarioId: source.scenarioId,
      blueprint,
    });
    console.log(`  Updated: invalid=${r.isinvalid}`);
    await callMakeTool('scenarios_activate', { teamId: TEAM_ID, scenarioId: source.scenarioId });
    console.log(`  Activated\n`);
  }
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  // Scenario 1: Main lead capture (unchanged)
  await updateScenario1();

  // Scenario 2+: Source-specific ingestion
  await updateSourceScenarios();

  // Final status
  console.log('=== ALL SCENARIOS ===\n');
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
