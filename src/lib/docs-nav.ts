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
