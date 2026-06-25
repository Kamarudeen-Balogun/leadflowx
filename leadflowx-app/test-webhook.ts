// LeadFlowX Webhook Test Script
// Run: npx tsx test-webhook.ts
//
// Sends test leads ONLY to your Make.com webhook.
// Edit the leads below to test different sources and scenarios.

const MAKE_WEBHOOK = "https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93";

// Edit these leads to test your workflow
const testLeads = [
  {
    name: "Sarah Mitchell",
    email: `sarah.mitchell.${Date.now()}@techcorp.io`,
    company: "TechCorp Industries",
    phone: "+1 (415) 555-0199",
    title: "Head of Engineering",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/sarahmitchell",
    location: "San Francisco, CA",
  },
  {
    name: "James Okonkwo",
    email: `j.okonkwo.${Date.now()}@financeplus.com`,
    company: "FinancePlus",
    phone: "+44 20 7946 0958",
    title: "VP of Sales",
    source: "LINKEDIN",
    campaignId: "camp-q4-2025",
    linkedin: "linkedin.com/in/jamesokonkwo",
    location: "London, UK",
  },
  {
    name: "Priya Nair",
    email: `priya.${Date.now()}@cloudnative.dev`,
    company: "CloudNative Labs",
    title: "CTO",
    source: "CAMPAIGN",
    campaignId: "camp-ai-webinar",
    linkedin: "linkedin.com/in/priyanair",
    location: "Bangalore, India",
  },
];

async function main() {
  console.log("\n  LeadFlowX Make.com Webhook Test");
  console.log(`  Sending ${testLeads.length} leads to Make.com\n`);
  console.log("=".repeat(60));

  for (let i = 0; i < testLeads.length; i++) {
    const lead = testLeads[i];
    console.log(`\n  [${i + 1}/${testLeads.length}] ${lead.name} (${lead.company})`);
    console.log(`    Source: ${lead.source}`);
    if (lead.campaignId) console.log(`    Campaign: ${lead.campaignId}`);

    try {
      const res = await fetch(MAKE_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead),
      });

      const body = await res.text();
      console.log(`    Status: ${res.status} ${res.statusText}`);
      if (body) console.log(`    Response: ${body.slice(0, 200)}`);
      console.log(`    ${res.ok ? "OK" : "FAIL"}`);
    } catch (err: any) {
      console.log(`    ERROR: ${err.message}`);
    }

    if (i < testLeads.length - 1) {
      console.log("    Waiting 2s...");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log("  Done. Check your Make.com scenario for incoming data.");
  console.log("  Remember: click 'Run once' in Make.com to re-arm the webhook.\n");
}

main();
