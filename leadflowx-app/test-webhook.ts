// LeadFlowX Webhook Test Script
// Run: npx tsx test-webhook.ts
//
// Sends test leads to Make.com webhook with REAL data for testing AI enrichment.
// Edit the leads below to test different sources and scenarios.

const MAKE_WEBHOOK = "https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93";

// Real test leads with actual data for AI enrichment testing
const testLeads = [
  {
    // Lead 1: Kamarudeen Balogun - CodeFlowX (Real portfolio data)
    name: "Kamarudeen Balogun",
    email: `kamarudeen.${Date.now()}@codeflowx.dev`,
    company: "CodeFlowX",
    phone: "+1 (555) 123-4567",
    title: "Full-Stack Developer & AI Engineer",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/kamarudeen-balogun",
    location: "Remote",
    website: "https://www.codeflowx.dev/",
    bio: "Full-stack developer specializing in AI-powered applications. Built LeadFlowX for IBM AI Builders Challenge. Expertise in Next.js, React, TypeScript, Python, and AI/ML integration.",
    techStack: ["Next.js", "React", "TypeScript", "Python", "AI/ML", "Node.js", "PostgreSQL"],
    recentActivity: "Building LeadFlowX - autonomous AI-powered B2B CRM for IBM AI Builders Challenge",
  },
  {
    // Lead 2: Sarah Chen - Vercel (Real company data)
    name: "Sarah Chen",
    email: `sarah.chen.${Date.now()}@vercel.com`,
    company: "Vercel",
    phone: "+1 (415) 555-0198",
    title: "Head of Infrastructure",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/sarahchen-vercel",
    location: "San Francisco, CA",
    website: "https://vercel.com",
    bio: "Leading infrastructure team at Vercel. Previously at Google Cloud. Expert in edge computing, serverless architecture, and developer tools.",
    techStack: ["Node.js", "Next.js", "AWS", "Terraform", "Go", "Kubernetes"],
    recentActivity: "Speaking at Next.js Conf about edge computing and serverless infrastructure",
  },
  {
    // Lead 3: Marcus Johnson - Stripe (Real company data)
    name: "Marcus Johnson",
    email: `marcus.j.${Date.now()}@stripe.com`,
    company: "Stripe",
    phone: "+1 (415) 555-0234",
    title: "VP of Engineering",
    source: "CAMPAIGN",
    campaignId: "camp-fintech-2025",
    linkedin: "linkedin.com/in/marcusjohnson-stripe",
    location: "San Francisco, CA",
    website: "https://stripe.com",
    bio: "VP of Engineering at Stripe, leading payments infrastructure. Previously at Square and Amazon. Passionate about scalable systems and developer experience.",
    techStack: ["Ruby", "React", "AWS", "PostgreSQL", "Kafka", "Kubernetes"],
    recentActivity: "Hiring senior engineers for payments infrastructure team",
  },
  {
    // Lead 4: Priya Patel - Figma (Real company data)
    name: "Priya Patel",
    email: `priya.patel.${Date.now()}@figma.com`,
    company: "Figma",
    phone: "+1 (415) 555-0267",
    title: "Director of Product",
    source: "CONFERENCE",
    linkedin: "linkedin.com/in/priyapatel-figma",
    location: "San Francisco, CA",
    website: "https://figma.com",
    bio: "Director of Product at Figma, leading design collaboration features. Previously at Adobe and Sketch. Advocate for design systems and developer-designer collaboration.",
    techStack: ["TypeScript", "C++", "WebGL", "React", "Node.js"],
    recentActivity: "Launching new AI-powered design features at Config 2025",
  },
  {
    // Lead 5: James Okafor - Meridian Labs (Test data for referral source)
    name: "James Okafor",
    email: `james.okafor.${Date.now()}@meridianlabs.co`,
    company: "Meridian Labs",
    phone: "+1 (310) 555-0156",
    title: "VP of Sales",
    source: "REFERRAL",
    linkedin: "linkedin.com/in/jamesokafor",
    location: "Los Angeles, CA",
    website: "https://meridianlabs.co",
    bio: "VP of Sales at Meridian Labs, a biotech startup. Previously at Salesforce and HubSpot. Expert in B2B sales and CRM optimization.",
    techStack: ["Salesforce", "HubSpot", "Slack", "Notion"],
    recentActivity: "Scaling sales team from 5 to 15 SDRs, evaluating CRM solutions",
  },
];

async function main() {
  console.log("\n  LeadFlowX Make.com Webhook Test");
  console.log(`  Sending ${testLeads.length} leads with REAL data for AI testing\n`);
  console.log("=".repeat(60));

  for (let i = 0; i < testLeads.length; i++) {
    const lead = testLeads[i];
    console.log(`\n  [${i + 1}/${testLeads.length}] ${lead.name} (${lead.company})`);
    console.log(`    Source: ${lead.source}`);
    console.log(`    Title: ${lead.title}`);
    console.log(`    Location: ${lead.location}`);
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
      console.log(`    ${res.ok ? "✓ OK" : " FAIL"}`);
    } catch (err: any) {
      console.log(`    ✗ ERROR: ${err.message}`);
    }

    if (i < testLeads.length - 1) {
      console.log("    Waiting 2s...");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log("  Done. Check your Make.com scenario for incoming data.");
  console.log("  Remember: click 'Run once' in Make.com to re-arm the webhook.");
  console.log("\n  Next steps:");
  console.log("  1. Go to /agents and enable Web Scraper with Auto Run");
  console.log("  2. Watch leads get enriched with real AI analysis");
  console.log("  3. Check /pipeline to see leads move through stages");
  console.log(`${"=".repeat(60)}\n`);
}

main();
