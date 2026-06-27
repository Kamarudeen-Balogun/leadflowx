// LeadFlowX Make.com Webhook Test
// Run: npx tsx test-webhook.ts
//
// Sends test leads to Make.com webhook only.
// Make.com will then forward to LeadFlowX via your scenario.

const MAKE_WEBHOOK = "https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93";

const testLeads = [
  {
    name: "Kamarudeen Balogun",
    email: "balogunkamarudeen.a@gmail.com",
    company: "CodeFlowX",
    phone: "+1 (555) 123-4567",
    title: "Full-Stack Developer & AI Engineer",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/kamarudeen-balogun",
    location: "Remote",
    companyWebsite: "https://www.codeflowx.dev/",
    bio: "Full-stack developer specializing in AI-powered applications. Building automation workflows example is (Building a Zero-Downtime Voice-to-WhatsApp Dispatch System for Mama Tee's Kitchen).",
  },
  {
    name: "Sarah Chen",
    email: `villa30kay@gmail.com`,
    company: "Vercel",
    phone: "+1 (415) 555-0198",
    title: "Head of Infrastructure",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/sarahchen-vercel",
    location: "San Francisco, CA",
    companyWebsite: "https://vercel.com",
    bio: "Leading infrastructure team at Vercel. Previously at Google Cloud.",
  },
  {
    name: "Marcus Johnson",
    email: `villa22kay@gmail.com`,
    company: "Stripe",
    phone: "+1 (415) 555-0234",
    title: "VP of Engineering",
    source: "CAMPAIGN",
    campaignId: "camp-fintech-2025",
    linkedin: "linkedin.com/in/marcusjohnson-stripe",
    location: "San Francisco, CA",
    companyWebsite: "https://stripe.com",
  },
];

async function sendTest(label: string, url: string, data: any) {
  console.log(`\n  → ${label}`);
  console.log(`    POST ${url}`);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.text();
    const status = res.ok ? "OK" : "FAIL";
    console.log(`    [${status}] ${res.status} — ${body.slice(0, 150)}`);
    return res.ok;
  } catch (err: any) {
    console.log(`    [ERROR] ${err.message}`);
    return false;
  }
}

async function main() {
  console.log("\n  LeadFlowX Make.com Webhook Test");
  console.log(`  Sending ${testLeads.length} leads to Make.com\n`);
  console.log("─".repeat(60));

  for (let i = 0; i < testLeads.length; i++) {
    const lead = testLeads[i];
    await sendTest(`Lead ${i + 1}: ${lead.name} (${lead.company})`, MAKE_WEBHOOK, lead);
    if (i < testLeads.length - 1) {
      console.log("    Waiting 2s...");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  console.log("\n" + "─".repeat(60));
  console.log("  Done. Check Make.com scenario for incoming data.");
  console.log("  Remember: click 'Run once' in Make.com to re-arm the webhook.");
  console.log("─".repeat(60) + "\n");
}

main();
