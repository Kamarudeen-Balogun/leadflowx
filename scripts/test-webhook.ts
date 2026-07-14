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
    phone: "+234 813 399 1982",
    title: "AI Automation Specialist & Developer",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/kamarudeen-balogun",
    location: "Remote",
    companyWebsite: "https://www.codeflowx.dev/",
    bio: "Full-stack developer specializing in AI-powered applications. Building automation workflows example is (Building a Zero-Downtime Voice-to-WhatsApp Dispatch System for Mama Tee's Kitchen).",
  },
  {
    name: "Amara Okafor",
    email: "amara.okafor@paystack-test.com",
    company: "Paystack",
    phone: "+234 805 123 4567",
    title: "Director of Product Marketing",
    source: "CONFERENCE",
    linkedin: "linkedin.com/in/amara-okafor-ps",
    location: "Lagos, Nigeria",
    companyWebsite: "https://paystack.com",
    bio: "Experienced product marketer focused on fintech solutions across Africa. Passionate about financial inclusion and digital payments."
  },
  {
    name: "Elena Rodriguez",
    email: "elena.rodriguez@okta-test.com",
    company: "Okta",
    phone: "+1 (206) 555-0912",
    title: "Senior Security Engineer",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/elenarodriguez-sec",
    location: "Seattle, WA",
    companyWebsite: "https://www.okta.com",
    bio: "Cloud security specialist with 10+ years of experience in IAM. Co-authored the recent whitepaper on zero-trust architectures."
  },
  {
    name: "David Kim",
    email: "d.kim@hubspot-test.com",
    company: "HubSpot",
    phone: "+1 (617) 555-3344",
    title: "Regional Sales Director",
    source: "CAMPAIGN",
    campaignId: "camp-b2b-q3-2026",
    linkedin: "linkedin.com/in/davidkim-sales",
    location: "Boston, MA",
    companyWebsite: "https://www.hubspot.com",
    bio: "Leads the Northeast enterprise sales team. Focused on scalable CRM strategies and inbound marketing growth."
  },
  {
    name: "Jessica Alba",
    email: "jessica@honest-test.com",
    company: "The Honest Company",
    phone: "+1 (310) 555-7788",
    title: "Founder & Chief Creative Officer",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/jessicaalba",
    location: "Los Angeles, CA",
    companyWebsite: "https://www.honest.com",
    bio: "Founder of The Honest Company, advocating for ethical consumerism and clean baby/beauty products."
  },
  {
    name: "Tim Cook",
    email: "tcook@apple-test.com",
    company: "Apple",
    phone: "+1 (408) 555-9901",
    title: "CEO",
    source: "REFERRAL",
    linkedin: "linkedin.com/in/timcook-apple",
    location: "Cupertino, California",
    companyWebsite: "https://www.apple.com",
    bio: "Chief Executive Officer at Apple, overseeing all worldwide operations, retail, and product development."
  },
  {
    name: "Tunde Kehinde",
    email: "tunde.k@lidya-test.com",
    company: "Lidya",
    phone: "+234 803 999 8877",
    title: "Co-Founder",
    source: "COLD_OUTREACH",
    linkedin: "linkedin.com/in/tundekehinde",
    location: "Lagos, Nigeria",
    companyWebsite: "https://www.lidya.co",
    bio: "Co-founder of Lidya, a financial services platform improving access to credit for SMEs across frontier markets."
  },
  {
    name: "Melanie Perkins",
    email: "melanie@canva-test.com",
    company: "Canva",
    phone: "+61 2 5550 1234",
    title: "Co-Founder & CEO",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/melanieperkins",
    location: "Sydney, Australia",
    companyWebsite: "https://www.canva.com",
    bio: "Tech entrepreneur and CEO of Canva, democratizing design software for millions of users worldwide."
  },
  {
    name: "Guillermo Rauch",
    email: "rauchg@vercel-test.com",
    company: "Vercel",
    phone: "+1 (415) 555-8822",
    title: "CEO & Founder",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/guillermorauch",
    location: "San Francisco, CA",
    companyWebsite: "https://vercel.com",
    bio: "Creator of Next.js and founder of Vercel. Passionate about improving the frontend developer experience and edge computing."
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
  {
    name: "Satya Nadella",
    email: "satya@microsoft-test.com",
    company: "Microsoft",
    phone: "+1 (555) 000-0001",
    title: "CEO",
    source: "LINKEDIN",
    linkedin: "linkedin.com/in/satyanadella",
    location: "Redmond, Washington",
    companyWebsite: "https://www.microsoft.com",
    bio: "CEO of Microsoft, leading the company's transformation, AI development, and cloud computing initiatives."
  },
  {
    name: "Bill Gates",
    email: "bill@gatesfoundation-test.com",
    company: "Bill & Melinda Gates Foundation",
    phone: "+1 (555) 000-0002",
    title: "Co-Chair",
    source: "WEB_FORM",
    linkedin: "linkedin.com/in/williamhgates",
    location: "Seattle, Washington",
    companyWebsite: "https://www.gatesfoundation.org",
    bio: "Co-founder of Microsoft and co-chair of the Bill & Melinda Gates Foundation, focusing on global health, education, and climate change."
  },
  {
    name: "Richard Branson",
    email: "richard@virgin-test.com",
    company: "Virgin Group",
    phone: "+1 (555) 000-0003",
    title: "Founder",
    source: "CONFERENCE",
    linkedin: "linkedin.com/in/rbranson",
    location: "London, UK",
    companyWebsite: "https://www.virgin.com",
    bio: "Entrepreneur and founder of the Virgin Group, which controls more than 400 companies in various fields including travel, telecommunications, and spaceflight."
  },
  {
    name: "Arianna Huffington",
    email: "arianna@thriveglobal-test.com",
    company: "Thrive Global",
    phone: "+1 (555) 000-0004",
    title: "Founder & CEO",
    source: "COLD_OUTREACH",
    linkedin: "linkedin.com/in/ariannahuffington",
    location: "New York, New York",
    companyWebsite: "https://thriveglobal.com",
    bio: "Co-founder of The Huffington Post and founder/CEO of Thrive Global, a company dedicated to ending the stress and burnout epidemic."
  },
  {
    name: "Marc Benioff",
    email: "marc@salesforce-test.com",
    company: "Salesforce",
    phone: "+1 (555) 000-0005",
    title: "Chair & CEO",
    source: "REFERRAL",
    linkedin: "linkedin.com/in/marcbenioff",
    location: "San Francisco, California",
    companyWebsite: "https://www.salesforce.com",
    bio: "Internet entrepreneur and philanthropist, co-creator and CEO of Salesforce, and a leading pioneer in cloud computing and enterprise software."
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
