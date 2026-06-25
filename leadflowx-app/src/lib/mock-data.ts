export type PipelineStage = "inbound" | "ai_qualifying" | "high_intent" | "ready_for_human";

export interface Lead {
  id: string;
  name: string;
  initials: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  linkedin: string;
  location: string;
  industry: string;
  companySize: string;
  revenue: string;
  techStack: string[];
  intentScore: number;
  pipelineStage: PipelineStage;
  source: string;
  lastActive: string;
  aiProcessing: boolean;
  aiInsight?: string;
  aiContextSummary?: string;
  aiSignals?: string[];
  outreachSubject?: string;
  outreachBody?: string;
  outreachConfidence?: number;
}

export interface AgentAction {
  id: string;
  leadName: string;
  leadId: string;
  company: string;
  action: string;
  time: string;
  status: "Complete" | "Processing" | "Pending Review";
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: "intent" | "enrichment" | "outreach" | "system";
}

export const leads: Lead[] = [
  {
    id: "david-chen",
    name: "David Chen",
    initials: "DC",
    title: "VP of Engineering",
    company: "Stripe",
    email: "david.chen@stripe.com",
    phone: "+1 (415) 555-0142",
    linkedin: "linkedin.com/in/davidchen",
    location: "San Francisco, CA",
    industry: "Fintech",
    companySize: "5,000–10,000",
    revenue: "$1B+",
    techStack: ["PostgreSQL", "React", "AWS", "Kubernetes", "TypeScript", "Docker"],
    intentScore: 94,
    pipelineStage: "high_intent",
    source: "LinkedIn",
    lastActive: "2h ago",
    aiProcessing: false,
    aiInsight: "Posted about scaling PostgreSQL at Stripe's infrastructure level. High buying signal.",
    aiContextSummary: "David recently posted on LinkedIn about scaling PostgreSQL at Stripe's infrastructure level. His team is actively evaluating database orchestration tools. Combined with Stripe's recent Series funding and engineering hiring spree, there is a high probability of converting to our enterprise tier.",
    aiSignals: ["Scaling Signal", "Enterprise Tier", "Active Buyer"],
    outreachSubject: "Thoughts on scaling PostgreSQL at Stripe?",
    outreachBody: `Hi David,

I came across your recent post about PostgreSQL scaling challenges at Stripe. It resonated with what we're seeing across several high-growth fintech companies.

We've built an orchestration layer that helps engineering teams manage database scaling without the operational overhead — specifically designed for teams running Postgres at your scale.

Would you be open to a 15-minute call to explore if this aligns with your roadmap?

Best,
Alex Mercer`,
    outreachConfidence: 95,
  },
  {
    id: "sarah-jenkins",
    name: "Sarah Jenkins",
    initials: "SJ",
    title: "Head of Infrastructure",
    company: "Vercel",
    email: "sarah.j@vercel.com",
    phone: "+1 (415) 555-0198",
    linkedin: "linkedin.com/in/sarahjenkins",
    location: "Remote",
    industry: "Developer Tools",
    companySize: "500–1,000",
    revenue: "$100M–$500M",
    techStack: ["Node.js", "Next.js", "AWS", "Terraform", "Go"],
    intentScore: 98,
    pipelineStage: "high_intent",
    source: "Website",
    lastActive: "30m ago",
    aiProcessing: false,
    aiInsight: "Posted about scaling infrastructure. Strong buying signal detected.",
    aiContextSummary: "Sarah has been actively engaging with content about edge computing and serverless infrastructure. Vercel's recent expansion into backend services suggests they need robust lead management tooling for their enterprise sales motion.",
    aiSignals: ["Infrastructure Scaling", "Enterprise Expansion", "Content Engagement"],
    outreachSubject: "Scaling Vercel's enterprise pipeline",
    outreachBody: `Hi Sarah,

I noticed your recent talks on infrastructure scaling and Vercel's push into enterprise. It got me thinking about how teams like yours manage the sales pipeline alongside the deployment pipeline.

LeadFlowX automates the enrichment and qualification of inbound enterprise leads — so your SDRs can focus on relationships, not research.

Would love to show you what we've built. Got 15 minutes this week?

Best,
Alex Mercer`,
    outreachConfidence: 92,
  },
  {
    id: "michael-chang",
    name: "Michael Chang",
    initials: "MC",
    title: "Director of Revenue Ops",
    company: "DataSync Inc.",
    email: "m.chang@datasync.io",
    phone: "+1 (650) 555-0177",
    linkedin: "linkedin.com/in/michaelchang",
    location: "Palo Alto, CA",
    industry: "Data Infrastructure",
    companySize: "200–500",
    revenue: "$50M–$100M",
    techStack: ["Python", "Snowflake", "dbt", "Salesforce", "HubSpot"],
    intentScore: 78,
    pipelineStage: "ai_qualifying",
    source: "Webinar",
    lastActive: "1h ago",
    aiProcessing: true,
    aiInsight: "Attended our webinar on AI-driven CRM. Currently evaluating tools.",
  },
  {
    id: "elena-rostova",
    name: "Elena Rostova",
    initials: "ER",
    title: "CTO",
    company: "Global Dynamics",
    email: "elena@globaldynamics.com",
    phone: "+1 (212) 555-0134",
    linkedin: "linkedin.com/in/elenarostova",
    location: "New York, NY",
    industry: "Enterprise Software",
    companySize: "1,000–5,000",
    revenue: "$500M–$1B",
    techStack: ["Java", "Kubernetes", "Azure", "Oracle DB", "React"],
    intentScore: 65,
    pipelineStage: "ai_qualifying",
    source: "Conference",
    lastActive: "3h ago",
    aiProcessing: true,
    aiInsight: "Met at SaaStr. Expressed interest in AI automation for sales teams.",
  },
  {
    id: "james-okafor",
    name: "James Okafor",
    initials: "JO",
    title: "VP Sales",
    company: "Meridian Labs",
    email: "james@meridianlabs.co",
    phone: "+1 (310) 555-0156",
    linkedin: "linkedin.com/in/jamesokafor",
    location: "Los Angeles, CA",
    industry: "Biotech",
    companySize: "100–200",
    revenue: "$10M–$50M",
    techStack: ["HubSpot", "Slack", "Notion", "Zapier"],
    intentScore: 82,
    pipelineStage: "ready_for_human",
    source: "Referral",
    lastActive: "4h ago",
    aiProcessing: false,
    aiInsight: "Referred by existing customer. High fit for mid-market tier.",
    aiContextSummary: "James was referred by our existing customer at Genomics Inc. Meridian Labs is scaling their sales team from 5 to 15 SDRs and needs automated lead enrichment to maintain quality at scale.",
    aiSignals: ["Referral Lead", "Team Scaling", "Mid-Market Fit"],
    outreachSubject: "Intro from the Genomics team",
    outreachBody: `Hi James,

Your colleague at Genomics mentioned you're scaling the sales team at Meridian Labs. Congratulations on the growth!

They mentioned the biggest challenge is keeping lead quality high while onboarding new reps. LeadFlowX was built for exactly this — autonomous enrichment so every rep starts with full context.

Would love to walk you through a quick demo. How does Thursday look?

Best,
Alex Mercer`,
    outreachConfidence: 88,
  },
  {
    id: "priya-sharma",
    name: "Priya Sharma",
    initials: "PS",
    title: "Head of Growth",
    company: "Nexus AI",
    email: "priya@nexusai.dev",
    phone: "+1 (628) 555-0189",
    linkedin: "linkedin.com/in/priyasharma",
    location: "Seattle, WA",
    industry: "Artificial Intelligence",
    companySize: "50–100",
    revenue: "$5M–$10M",
    techStack: ["Python", "PyTorch", "AWS", "FastAPI", "PostgreSQL"],
    intentScore: 71,
    pipelineStage: "inbound",
    source: "Website Form",
    lastActive: "5h ago",
    aiProcessing: false,
  },
  {
    id: "alex-thompson",
    name: "Alex Thompson",
    initials: "AT",
    title: "Marketing Director",
    company: "Acme Corp",
    email: "alex.t@acmecorp.com",
    phone: "+1 (555) 123-4567",
    linkedin: "linkedin.com/in/alexthompson",
    location: "Chicago, IL",
    industry: "Manufacturing",
    companySize: "500–1,000",
    revenue: "$100M–$500M",
    techStack: ["Salesforce", "Marketo", "Tableau"],
    intentScore: 45,
    pipelineStage: "inbound",
    source: "Website Form",
    lastActive: "1d ago",
    aiProcessing: false,
  },
  {
    id: "maria-garcia",
    name: "Maria Garcia",
    initials: "MG",
    title: "CEO",
    company: "BrightPath",
    email: "maria@brightpath.io",
    phone: "+1 (305) 555-0145",
    linkedin: "linkedin.com/in/mariagarcia",
    location: "Miami, FL",
    industry: "EdTech",
    companySize: "10–50",
    revenue: "$1M–$5M",
    techStack: ["Notion", "Airtable", "Zapier", "HubSpot"],
    intentScore: 58,
    pipelineStage: "inbound",
    source: "LinkedIn",
    lastActive: "6h ago",
    aiProcessing: false,
  },
  {
    id: "tom-wilson",
    name: "Tom Wilson",
    initials: "TW",
    title: "Head of Partnerships",
    company: "CloudSync",
    email: "tom@cloudsync.dev",
    phone: "+1 (408) 555-0167",
    linkedin: "linkedin.com/in/tomwilson",
    location: "San Jose, CA",
    industry: "Cloud Infrastructure",
    companySize: "200–500",
    revenue: "$50M–$100M",
    techStack: ["AWS", "GCP", "Terraform", "Go", "React"],
    intentScore: 88,
    pipelineStage: "ready_for_human",
    source: "Referral",
    lastActive: "2h ago",
    aiProcessing: false,
    aiInsight: "Strategic partnership opportunity. CloudSync integrates with our target stack.",
    aiContextSummary: "Tom is exploring partnership opportunities for CloudSync's infrastructure platform. Their product complements ours and could open enterprise channels. High-value connection beyond direct sales.",
    aiSignals: ["Partnership Opportunity", "Stack Integration", "Enterprise Channel"],
    outreachSubject: "CloudSync + LeadFlowX partnership exploration",
    outreachBody: `Hi Tom,

I've been following CloudSync's work in multi-cloud orchestration and I see strong alignment with what we're building at LeadFlowX.

Our AI agents could benefit from CloudSync's infrastructure layer, and your customers could benefit from autonomous lead enrichment. Win-win.

Would love to explore a partnership. Free for a call next week?

Best,
Alex Mercer`,
    outreachConfidence: 90,
  },
  {
    id: "nina-patel",
    name: "Nina Patel",
    initials: "NP",
    title: "Product Manager",
    company: "DataForge",
    email: "nina@dataforge.io",
    phone: "+1 (512) 555-0123",
    linkedin: "linkedin.com/in/ninapatel",
    location: "Austin, TX",
    industry: "Data Analytics",
    companySize: "100–200",
    revenue: "$10M–$50M",
    techStack: ["Python", "Spark", "Snowflake", "React"],
    intentScore: 52,
    pipelineStage: "inbound",
    source: "Website Form",
    lastActive: "8h ago",
    aiProcessing: false,
  },
  {
    id: "ryan-cooper",
    name: "Ryan Cooper",
    initials: "RC",
    title: "Sales Director",
    company: "Elevate AI",
    email: "ryan@elevateai.com",
    phone: "+1 (720) 555-0198",
    linkedin: "linkedin.com/in/ryancooper",
    location: "Denver, CO",
    industry: "AI/ML",
    companySize: "50–100",
    revenue: "$5M–$10M",
    techStack: ["Python", "AWS", "Salesforce", "Outreach"],
    intentScore: 67,
    pipelineStage: "inbound",
    source: "Cold Outreach",
    lastActive: "12h ago",
    aiProcessing: false,
  },
  {
    id: "david-park",
    name: "David Park",
    initials: "DP",
    title: "Engineering Manager",
    company: "Stripe",
    email: "d.park@stripe.com",
    phone: "+1 (415) 555-0201",
    linkedin: "linkedin.com/in/davidpark",
    location: "San Francisco, CA",
    industry: "Fintech",
    companySize: "5,000–10,000",
    revenue: "$1B+",
    techStack: ["Ruby", "React", "AWS", "PostgreSQL"],
    intentScore: 91,
    pipelineStage: "high_intent",
    source: "Website",
    lastActive: "45m ago",
    aiProcessing: false,
    aiInsight: "Engaged with pricing page 3x this week.",
    aiContextSummary: "David has visited our pricing page multiple times and downloaded our enterprise integration guide. His team at Stripe is evaluating CRM solutions to replace their custom-built internal tool.",
    aiSignals: ["Repeat Visitor", "Pricing Interest", "Integration Research"],
    outreachSubject: "Enterprise integration at Stripe",
    outreachBody: `Hi David,

I noticed your team has been exploring our enterprise integration docs. Stripe's engineering-first approach to tooling is exactly who we built LeadFlowX for.

Our API-first design means your team can customize every part of the enrichment pipeline. Happy to set up a technical deep-dive with our engineering team.

Interested?

Best,
Alex Mercer`,
    outreachConfidence: 89,
  },
  {
    id: "lisa-monroe",
    name: "Lisa Monroe",
    initials: "LM",
    title: "VP Product",
    company: "Figma",
    email: "lisa@figma.com",
    phone: "+1 (415) 555-0234",
    linkedin: "linkedin.com/in/lisamonroe",
    location: "San Francisco, CA",
    industry: "Design Tools",
    companySize: "500–1,000",
    revenue: "$100M–$500M",
    techStack: ["TypeScript", "C++", "AWS", "PostgreSQL"],
    intentScore: 87,
    pipelineStage: "high_intent",
    source: "Content Download",
    lastActive: "1h ago",
    aiProcessing: false,
    aiInsight: "Downloaded enterprise whitepaper.",
    aiContextSummary: "Lisa downloaded our enterprise CRM migration guide and attended last week's webinar. Figma is growing their enterprise sales team and needs better lead qualification workflows.",
    aiSignals: ["Content Engaged", "Enterprise Growth", "Webinar Attendee"],
    outreachSubject: "Enterprise lead qualification at Figma",
    outreachBody: `Hi Lisa,

Thanks for downloading our enterprise migration guide and joining the webinar last week. It's clear Figma is investing in scaling the enterprise sales motion.

LeadFlowX can automate the lead qualification that's currently eating up your SDRs' time. We've seen similar design-tool companies reduce qualification time by 80%.

Would a 20-minute demo make sense?

Best,
Alex Mercer`,
    outreachConfidence: 86,
  },
  {
    id: "carlos-ruiz",
    name: "Carlos Ruiz",
    initials: "CR",
    title: "Head of Sales",
    company: "Notion",
    email: "carlos@notion.so",
    phone: "+1 (415) 555-0267",
    linkedin: "linkedin.com/in/carlosruiz",
    location: "San Francisco, CA",
    industry: "Productivity Software",
    companySize: "500–1,000",
    revenue: "$100M–$500M",
    techStack: ["React", "Node.js", "AWS", "PostgreSQL", "Redis"],
    intentScore: 84,
    pipelineStage: "high_intent",
    source: "Event",
    lastActive: "3h ago",
    aiProcessing: false,
    aiInsight: "Met at SaaStr Annual. Expressed frustration with current CRM.",
  },
  {
    id: "globex-corp",
    name: "Globex Corp",
    initials: "GC",
    title: "Procurement Manager",
    company: "Globex Corp",
    email: "procurement@globex.com",
    phone: "+1 (800) 555-0100",
    linkedin: "linkedin.com/company/globex",
    location: "Springfield, IL",
    industry: "Conglomerate",
    companySize: "10,000+",
    revenue: "$1B+",
    techStack: ["SAP", "Salesforce", "Oracle", "Java"],
    intentScore: 95,
    pipelineStage: "ready_for_human",
    source: "RFP Response",
    lastActive: "1h ago",
    aiProcessing: false,
    aiInsight: "Responded to our RFP. Enterprise deal with multi-year commitment potential.",
    aiContextSummary: "Globex Corp submitted an RFP response indicating strong interest in our enterprise tier. Their procurement team has budget allocated for Q3. This is a high-value, multi-year deal opportunity.",
    aiSignals: ["RFP Response", "Budget Allocated", "Enterprise Deal"],
    outreachSubject: "LeadFlowX enterprise proposal for Globex",
    outreachBody: `Hi,

Thank you for your RFP response. We're excited about the opportunity to partner with Globex Corp.

Our enterprise tier includes dedicated support, custom integrations, and SLA guarantees that align with your requirements. I'd like to schedule a call with your procurement team to walk through the proposal.

Does next Tuesday work?

Best,
Alex Mercer`,
    outreachConfidence: 93,
  },
  {
    id: "initech-llc",
    name: "Initech LLC",
    initials: "IL",
    title: "IT Director",
    company: "Initech LLC",
    email: "it@initech.com",
    phone: "+1 (512) 555-0200",
    linkedin: "linkedin.com/company/initech",
    location: "Austin, TX",
    industry: "Software",
    companySize: "200–500",
    revenue: "$50M–$100M",
    techStack: ["Java", "Oracle", "Salesforce", "Jenkins"],
    intentScore: 92,
    pipelineStage: "ready_for_human",
    source: "Demo Request",
    lastActive: "2h ago",
    aiProcessing: false,
    aiInsight: "Requested a live demo. Currently using Salesforce but frustrated with costs.",
  },
  {
    id: "umbrella-inc",
    name: "Umbrella Inc",
    initials: "UI",
    title: "Head of Operations",
    company: "Umbrella Inc",
    email: "ops@umbrella.co",
    phone: "+1 (305) 555-0300",
    linkedin: "linkedin.com/company/umbrella",
    location: "Miami, FL",
    industry: "Pharmaceuticals",
    companySize: "1,000–5,000",
    revenue: "$500M–$1B",
    techStack: ["SAP", "Salesforce", "Python", "Azure"],
    intentScore: 89,
    pipelineStage: "ready_for_human",
    source: "Partner Referral",
    lastActive: "4h ago",
    aiProcessing: false,
    aiInsight: "Referred by integration partner. Looking to automate sales workflows.",
  },
];

export const recentActions: AgentAction[] = [
  { id: "a1", leadName: "Sarah Jenkins", leadId: "sarah-jenkins", company: "TechNova Solutions", action: "Intent Scored", time: "2 min ago", status: "Complete" },
  { id: "a2", leadName: "Michael Chang", leadId: "michael-chang", company: "DataSync Inc.", action: "Email Drafted", time: "8 min ago", status: "Pending Review" },
  { id: "a3", leadName: "Elena Rostova", leadId: "elena-rostova", company: "Global Dynamics", action: "LinkedIn Scraped", time: "15 min ago", status: "Processing" },
  { id: "a4", leadName: "James Okafor", leadId: "james-okafor", company: "Meridian Labs", action: "Company Enriched", time: "22 min ago", status: "Complete" },
  { id: "a5", leadName: "Priya Sharma", leadId: "priya-sharma", company: "Nexus AI", action: "Intent Scored", time: "31 min ago", status: "Complete" },
];

export const notifications: Notification[] = [
  { id: "n1", title: "High Intent Lead Detected", message: "Sarah Jenkins (Vercel) scored 98/100 intent. Ready for outreach.", time: "2 min ago", read: false, type: "intent" },
  { id: "n2", title: "Enrichment Complete", message: "David Chen's profile has been enriched with latest LinkedIn activity.", time: "15 min ago", read: false, type: "enrichment" },
  { id: "n3", title: "Email Draft Ready", message: "Outreach draft for James Okafor is ready for your review.", time: "30 min ago", read: false, type: "outreach" },
  { id: "n4", title: "System Update", message: "Web Scraper Agent throughput increased to 45 leads/min.", time: "1h ago", read: true, type: "system" },
  { id: "n5", title: "New Inbound Lead", message: "Priya Sharma from Nexus AI submitted a website form.", time: "2h ago", read: true, type: "intent" },
];

export function getLeadById(id: string): Lead | undefined {
  return leads.find((l) => l.id === id);
}

export function getLeadsByStage(stage: PipelineStage): Lead[] {
  return leads.filter((l) => l.pipelineStage === stage);
}

export function getKPIs() {
  const activeLeads = leads.length;
  const highIntent = leads.filter((l) => l.intentScore >= 80).length;
  const enrichmentRate = 94;
  return { activeLeads, highIntent, enrichmentRate };
}
