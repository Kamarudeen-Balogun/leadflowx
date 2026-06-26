// LeadFlowX Local Source Format Tests
// Run: npx tsx test-local-sources.ts
// Run specific: npx tsx test-local-sources.ts merge
//               npx tsx test-local-sources.ts all
//
// Tests all source formats against local LeadFlowX webhook.
// Verifies field normalization and cross-source merging.

const APP_URL = "http://localhost:3000";

const leads = {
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

  chatWidget: {
    source: "CHAT_WIDGET",
    visitor_name: "Lisa Wang",
    email: "lisa@designhub.co",
    company: "DesignHub",
    message: "Hi, I'm interested in your enterprise plan. Can we schedule a demo?",
    page_url: "https://leadflowx.com/pricing",
  },

  emailInbound: {
    source: "EMAIL_INBOUND",
    sender_name: "Robert Taylor",
    sender_email: "robert@scaleforce.com",
    subject: "Interested in LeadFlowX for our sales team",
    body: "We're a 200-person sales org looking for AI-powered CRM. Can you send pricing?",
    from: '"Robert Taylor" <robert@scaleforce.com>',
  },

  linkedinOrganic: {
    source: "LINKEDIN_ORGANIC",
    name: "Anna Kowalski",
    email: "anna.k@innovate.io",
    headline: "Director of Growth",
    company: "Innovate.io",
    location: "London, UK",
    profile_url: "linkedin.com/in/annakowalski",
  },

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

async function sendLocalTest(label: string, url: string, data: any) {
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

async function testAllSources() {
  divider();
  console.log("  Local Source Format Tests");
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
    await sendLocalTest(label, `${APP_URL}/api/webhooks/lead`, data);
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

  await sendLocalTest("1. Web Form (creates lead)", `${APP_URL}/api/webhooks/lead`, {
    name: "Test User",
    email,
    company: "TestCorp",
    title: "Developer",
    source: "WEB_FORM",
  });

  await sendLocalTest("2. Facebook Ads (merges, adds phone/city)", `${APP_URL}/api/webhooks/lead`, {
    source: "FACEBOOK_ADS",
    full_name: "Test User",
    email,
    phone: "+1-555-9999",
    city: "Austin",
    state: "TX",
  });

  await sendLocalTest("3. LinkedIn Ads (merges, adds linkedin)", `${APP_URL}/api/webhooks/lead`, {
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
  await testAllSources();
  await testMerge();
}

const mode = process.argv[2] || "all";

console.log("\n  LeadFlowX Local Source Tests");
console.log(`  Mode: ${mode}\n`);

switch (mode) {
  case "merge":
    testMerge();
    break;
  case "all":
    testAll();
    break;
  default:
    testAllSources();
}
