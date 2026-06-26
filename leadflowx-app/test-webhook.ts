// LeadFlowX Webhook Test Suite
// Run: npx tsx test-webhook.ts
// Run specific: npx tsx test-webhook.ts make
//               npx tsx test-webhook.ts local
//               npx tsx test-webhook.ts merge
//               npx tsx test-webhook.ts all

const APP_URL = "http://localhost:3000";
const MAKE_WEBHOOK = "https://hook.eu1.make.com/3daw7xm70mnnk09xfg5bhuvny4nn9t93";

// ─── Test Data ──────────────────────────────────────────────────────────────

const leads = {
  // Standard web form lead
  webForm: {
    name: "Sarah Johnson",
    email: "sarah@acmecorp.com",
    company: "Acme Corp",
    title: "VP of Engineering",
    phone: "+1-555-0123",
    source: "WEB_FORM",
    companyWebsite: "acmecorp.com",
    linkedin: "linkedin.com/in/sarahjohnson",
    location: "New York, NY",
    industry: "SaaS",
    companySize: "50-200",
  },

  // Facebook Ads format (full_name, job_title, city/state)
  facebookAds: {
    source: "FACEBOOK_ADS",
    full_name: "Mike Chen",
    email: "mike@techstart.io",
    job_title: "CTO",
    company: "TechStart",
    city: "San Francisco",
    state: "CA",
    website: "techstart.io",
  },

  // Google Ads format (First_Name/Last_Name split)
  googleAds: {
    source: "GOOGLE_ADS",
    First_Name: "Emily",
    Last_Name: "Rodriguez",
    email: "emily@brightedge.com",
    Phone: "+1-555-0456",
    Company: "BrightEdge Solutions",
    job_title: "Head of Marketing",
    website: "brightedge.com",
  },

  // LinkedIn Ads format
  linkedinAds: {
    source: "LINKEDIN_ADS",
    first_name: "David",
    last_name: "Kim",
    email: "david.kim@nexgen.ai",
    phone: "+1-555-0789",
    company: "NexGen AI",
    job_title: "CEO",
    linkedin_url: "linkedin.com/in/davidkim-ceo",
    website: "nexgen.ai",
  },

  // Chat Widget format
  chatWidget: {
    source: "CHAT_WIDGET",
    visitor_name: "Lisa Wang",
    email: "lisa@designhub.co",
    company: "DesignHub",
    message: "Hi, I'm interested in your enterprise plan. Can we schedule a demo?",
    page_url: "https://leadflowx.com/pricing",
  },

  // Inbound Email format
  emailInbound: {
    source: "EMAIL_INBOUND",
    sender_name: "Robert Taylor",
    sender_email: "robert@scaleforce.com",
    subject: "Interested in LeadFlowX for our sales team",
    body: "We're a 200-person sales org looking for AI-powered CRM. Can you send pricing?",
    from: '"Robert Taylor" <robert@scaleforce.com>',
  },

  // LinkedIn Organic
  linkedinOrganic: {
    source: "LINKEDIN_ORGANIC",
    name: "Anna Kowalski",
    email: "anna.k@innovate.io",
    headline: "Director of Growth",
    company: "Innovate.io",
    location: "London, UK",
    profile_url: "linkedin.com/in/annakowalski",
  },

  // Make.com format (canonical, already normalized)
  makeCom: {
    source: "MAKE_COM",
    name: "Carlos Rivera",
    email: "carlos@globalventures.com",
    company: "Global Ventures",
    title: "Managing Partner",
    phone: "+1-555-0321",
    linkedin: "linkedin.com/in/carlosrivera",
    location: "Miami, FL",
    companyWebsite: "globalventures.com",
    industry: "Venture Capital",
    companySize: "10-50",
  },
};

// ─── Helpers ────────────────────────────────────────────────────────────────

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

function divider() {
  console.log("\n" + "─".repeat(60));
}

// ─── Test Suites ────────────────────────────────────────────────────────────

async function testMakeCom() {
  divider();
  console.log("  Make.com Webhook Test");
  divider();
  console.log(`  Target: ${MAKE_WEBHOOK}`);

  await sendTest("Lead 1: Kamarudeen Balogun (CodeFlowX)", MAKE_WEBHOOK, {
    name: "Kamarudeen Balogun",
    email: "balogunkamarudeen.a@gmail.com",
    company: "CodeFlowX",
    phone: "+1 (555) 123-4567",
    title: "Full-Stack Developer & AI Engineer",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/kamarudeen-balogun",
    location: "Remote",
    companyWebsite: "https://www.codeflowx.dev/",
    bio: "Full-stack developer specializing in AI-powered applications. Built LeadFlowX for IBM AI Builders Challenge.",
  });

  await sendTest("Lead 2: Sarah Chen (Vercel)", MAKE_WEBHOOK, {
    name: "Sarah Chen",
    email: `sarah.chen.${Date.now()}@vercel.com`,
    company: "Vercel",
    phone: "+1 (415) 555-0198",
    title: "Head of Infrastructure",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/sarahchen-vercel",
    location: "San Francisco, CA",
    companyWebsite: "https://vercel.com",
    bio: "Leading infrastructure team at Vercel. Previously at Google Cloud.",
  });

  await sendTest("Lead 3: Marcus Johnson (Stripe)", MAKE_WEBHOOK, {
    name: "Marcus Johnson",
    email: `marcus.j.${Date.now()}@stripe.com`,
    company: "Stripe",
    phone: "+1 (415) 555-0234",
    title: "VP of Engineering",
    source: "CAMPAIGN",
    campaignId: "camp-fintech-2025",
    linkedin: "linkedin.com/in/marcusjohnson-stripe",
    location: "San Francisco, CA",
    companyWebsite: "https://stripe.com",
  });

  divider();
  console.log("  Done. Check Make.com scenario for incoming data.");
  console.log("  Remember: click 'Run once' in Make.com to re-arm the webhook.");
  divider();
}

async function testLocal() {
  divider();
  console.log("  Local LeadFlowX Webhook Tests (all sources)");
  divider();

  const tests: [string, Record<string, any>][] = [
    ["Web Form", leads.webForm],
    ["Facebook Ads", leads.facebookAds],
    ["Google Ads", leads.googleAds],
    ["LinkedIn Ads", leads.linkedinAds],
    ["Chat Widget", leads.chatWidget],
    ["Inbound Email", leads.emailInbound],
    ["LinkedIn Organic", leads.linkedinOrganic],
    ["Make.com", leads.makeCom],
  ];

  for (const [label, data] of tests) {
    await sendTest(label, `${APP_URL}/api/webhooks/lead`, data);
  }

  divider();
  console.log("  Done. Check leads at:");
  console.log(`  GET ${APP_URL}/api/leads`);
  console.log(`  GET ${APP_URL}/api/sources`);
  divider();
}

async function testMerge() {
  divider();
  console.log("  Cross-Source Merge Test");
  divider();
  console.log("  Sending same email from 3 different sources...");

  const email = `merge.test.${Date.now()}@testcorp.com`;

  // Source 1: Web form creates the lead
  await sendTest("1. Web Form (creates lead)", `${APP_URL}/api/webhooks/lead`, {
    name: "Test User",
    email,
    company: "TestCorp",
    title: "Developer",
    source: "WEB_FORM",
  });

  // Source 2: Facebook Ads should merge (fills empty fields)
  await sendTest("2. Facebook Ads (merges, adds phone/city)", `${APP_URL}/api/webhooks/lead`, {
    source: "FACEBOOK_ADS",
    full_name: "Test User",
    email,
    phone: "+1-555-9999",
    city: "Austin",
    state: "TX",
  });

  // Source 3: LinkedIn Ads should merge (adds linkedin, upgrades title)
  await sendTest("3. LinkedIn Ads (merges, adds linkedin)", `${APP_URL}/api/webhooks/lead`, {
    source: "LINKEDIN_ADS",
    first_name: "Test",
    last_name: "User",
    email,
    job_title: "Senior Developer",
    linkedin_url: "linkedin.com/in/testuser",
  });

  divider();
  console.log("  Expected: 1 create + 2 merges");
  console.log(`  Verify: GET ${APP_URL}/api/leads (search for ${email})`);
  divider();
}

async function testAll() {
  await testLocal();
  await testMerge();
  await testMakeCom();
}

// ─── Main ───────────────────────────────────────────────────────────────────

const mode = process.argv[2] || "all";

console.log("\n  LeadFlowX Webhook Test Suite");
console.log(`  Mode: ${mode}\n`);

switch (mode) {
  case "make":
    testMakeCom();
    break;
  case "local":
    testLocal();
    break;
  case "merge":
    testMerge();
    break;
  case "all":
    testAll();
    break;
  default:
    console.log("  Usage: npx tsx test-webhook.ts [make|local|merge|all]");
    console.log("    make   — Send to Make.com webhook");
    console.log("    local  — Test all sources against local app");
    console.log("    merge  — Test cross-source lead merging");
    console.log("    all    — Run everything");
    process.exit(1);
}
