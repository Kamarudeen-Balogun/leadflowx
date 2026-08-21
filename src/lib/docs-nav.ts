export interface DocsNavItem {
  slug: string;
  title: string;
  icon: string;
  category?: string;
}

export const docsNav: { category: string; items: DocsNavItem[] }[] = [
  {
    category: "Getting Started",
    items: [
      { slug: "getting-started", title: "Quick Start", icon: "rocket_launch" },
    ],
  },
  {
    category: "Guides",
    items: [
      { slug: "lead-capture", title: "Lead Capture", icon: "qr_code_2" },
      { slug: "webhooks", title: "Webhooks & Integrations", icon: "webhook" },
      { slug: "workflows", title: "Workflows & Automation", icon: "account_tree" },
      { slug: "email-setup", title: "Email Setup", icon: "mail" },
      { slug: "ai-agents", title: "AI Agents", icon: "psychology" },
      { slug: "ai-providers", title: "Bring Your Own AI", icon: "key" },
      { slug: "pipeline", title: "Pipeline & Leads", icon: "view_kanban" },
      { slug: "booking", title: "Scheduling & Booking", icon: "calendar_month" },
      { slug: "team", title: "Team & Sub-Accounts", icon: "groups" },
      { slug: "team-chat", title: "Team Chat", icon: "chat" },
      { slug: "credits", title: "Credits & Usage", icon: "toll" },
    ],
  },
  {
    category: "Integrations",
    items: [
      { slug: "make-com", title: "Make.com Integration", icon: "hub" },
      { slug: "zapier", title: "Zapier Integration", icon: "sync_alt" },
      { slug: "twitter", title: "X / Twitter Automation", icon: "public" },
    ],
  },
  {
    category: "API Reference",
    items: [
      { slug: "api-reference", title: "Overview", icon: "code" },
      { slug: "api-leads", title: "Leads", icon: "person_search" },
      { slug: "api-webhooks", title: "Webhooks", icon: "webhook" },
      { slug: "api-email", title: "Email", icon: "mail" },
      { slug: "api-agents", title: "Agents", icon: "smart_toy" },
      { slug: "api-queue", title: "Queue", icon: "queue" },
      { slug: "api-settings", title: "Settings & Auth", icon: "settings" },
    ],
  },
  {
    category: "Support",
    items: [
      { slug: "faq", title: "FAQ & Troubleshooting", icon: "help" },
    ],
  },
];

export function getAllSlugs(): string[] {
  return docsNav.flatMap((group) => group.items.map((item) => item.slug));
}

export function getNavForSlug(slug: string): DocsNavItem | undefined {
  for (const group of docsNav) {
    const found = group.items.find((item) => item.slug === slug);
    if (found) return found;
  }
  return undefined;
}

/**
 * One-line, user-facing description of each doc, keyed by slug. Shared by the
 * per-page SEO metadata (`generateMetadata`) and the /docs landing cards so the
 * two never drift apart.
 */
export const docDescriptions: Record<string, string> = {
  "getting-started": "Set up LeadFlowX and start capturing, enriching, and following up with leads in minutes.",
  "lead-capture": "Collect leads with a shareable link, a QR code, an embedded form, or a spreadsheet import — all feeding straight into your pipeline.",
  "webhooks": "Send leads into LeadFlowX from any source using your unique webhook URL.",
  "workflows": "Automate lead follow-up with trigger-and-action workflows — no code required.",
  "make-com": "Connect Make.com to capture leads from any source into LeadFlowX.",
  "zapier": "Connect Zapier to send leads from thousands of apps into LeadFlowX.",
  "twitter": "Import followers, capture prospects from search, send direct messages, and monitor X (Twitter) for new leads.",
  "email-setup": "Connect your email to send outreach and detect replies, and brand it with your own logo and colors.",
  "ai-agents": "How LeadFlowX automatically enriches, scores, and drafts outreach for your leads.",
  "ai-providers": "Use the built-in AI, or connect your own provider and API key — OpenAI, Anthropic, Gemini, and more — for full control over the models that power your AI.",
  "pipeline": "Manage your leads through the sales pipeline with a visual Kanban board.",
  "booking": "Let prospects book time with you on a public page — every booking becomes a lead and can sync to your calendar.",
  "credits": "How credits work — what uses them, when they're charged (only after your plan or free trial ends), and how to top up.",
  "team": "Invite people to your workspace, set their roles, and manage seats — available on Organization accounts.",
  "team-chat": "Chat with your whole organization in real time — messages, reactions, replies, read receipts, and file sharing.",
  "api-reference": "Reference for every LeadFlowX API endpoint.",
  "api-leads": "Create, read, update, and delete leads through the LeadFlowX API.",
  "api-webhooks": "Ingest leads from external sources through the LeadFlowX API.",
  "api-email": "Manage email accounts and verify connections through the LeadFlowX API.",
  "api-agents": "Configure and run the AI agents through the LeadFlowX API.",
  "api-queue": "Manage the AI processing queue through the LeadFlowX API.",
  "api-settings": "Manage settings, authentication, and notifications through the LeadFlowX API.",
  "faq": "Answers to common questions and troubleshooting for LeadFlowX.",
};
