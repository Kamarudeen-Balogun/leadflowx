"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface HelpPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PageHelp {
  title: string;
  description: string;
  tips: string[];
  docsLink: string;
  docsLabel: string;
}

const pageHelpMap: Record<string, PageHelp> = {
  "/dashboard": {
    title: "Dashboard",
    description: "Your command center for leads, KPIs, and queue status.",
    tips: [
      "KPIs update in real-time as leads move through the pipeline",
      "Use the queue control to trigger AI processing manually",
      "Enable Auto-Process to have leads processed automatically",
    ],
    docsLink: "/docs/getting-started",
    docsLabel: "Quick Start Guide",
  },
  "/pipeline": {
    title: "Pipeline",
    description: "Kanban board showing all leads by stage.",
    tips: [
      "Click any lead card to see full details and AI intelligence",
      "Leads move through stages automatically as AI agents process them",
      "Close leads as Won or Lost from the lead detail page",
    ],
    docsLink: "/docs/pipeline",
    docsLabel: "Pipeline & Leads Guide",
  },
  "/agents": {
    title: "AI Agents",
    description: "Manage and monitor your AI processing agents.",
    tips: [
      "Enable agents to process leads: Web Scraper → Intent Scorer → Outreach Drafter",
      "Click 'Run Now' to process up to 5 leads per batch",
      "Use 'Retry Failed' in the queue to reprocess failed leads",
      "Enable Auto-Process for hands-free lead processing",
    ],
    docsLink: "/docs/ai-agents",
    docsLabel: "AI Agents Guide",
  },
  "/agents/engine": {
    title: "AI Engine",
    description: "Use the built-in AI or connect your own provider and API key.",
    tips: [
      "Pick how your AI runs: built-in, your own provider, or one as a backup for the other",
      "Supports OpenAI, Anthropic, Gemini, Cohere, Mistral, Azure, and custom endpoints",
      "Your API key is stored encrypted — click 'Test my AI' to confirm it works",
      "Only Owners and Admins can add or switch providers",
    ],
    docsLink: "/docs/ai-providers",
    docsLabel: "Bring Your Own AI",
  },
  "/email-setup": {
    title: "Email Setup",
    description: "Configure SMTP/IMAP for outreach and reply detection.",
    tips: [
      "Use 'Auto-detect' to find IMAP settings from the email domain",
      "Gmail requires an App Password (not your regular password)",
      "Click 'Test Connection' to send a test email and verify your setup",
      "IMAP is needed for automatic reply detection",
    ],
    docsLink: "/docs/email-setup",
    docsLabel: "Email Setup Guide",
  },
  "/connected-accounts": {
    title: "Connected Accounts",
    description: "Link Telegram and social accounts for alerts and outreach.",
    tips: [
      "Connect Telegram to get lead alerts in your chat — tap Start in the bot to finish linking",
      "The page keeps checking for a minute after you open the bot, so give it a moment",
      "Disconnect any time; you'll stop receiving alerts on that channel",
    ],
    docsLink: "/docs/getting-started",
    docsLabel: "Quick Start Guide",
  },
  "/lead-capture": {
    title: "Lead Capture",
    description: "Collect leads with a link, QR code, embed, or file import.",
    tips: [
      "Share your public link or QR code anywhere to collect leads",
      "Embed a capture form on your own website with one snippet",
      "Already have a list? Use New Lead → Import from CSV or Excel",
    ],
    docsLink: "/docs/lead-capture",
    docsLabel: "Lead Capture",
  },
  "/scheduling": {
    title: "Scheduling",
    description: "Your public booking page, availability, and meetings.",
    tips: [
      "Set your weekly availability and meeting length in Booking page settings",
      "Share your booking link in your email signature or social bio",
      "Connect Google Calendar to auto-add Meet links and block busy times",
    ],
    docsLink: "/docs/booking",
    docsLabel: "Scheduling & Booking",
  },
  "/chat": {
    title: "Team Chat",
    description: "A real-time chat room for your whole organization.",
    tips: [
      "Everyone in your workspace shares one team room",
      "Reply, react with emoji, and share images, video, voice notes, and files",
      "Check marks and a 'Seen by' count show who has read a message",
    ],
    docsLink: "/docs/team-chat",
    docsLabel: "Team Chat",
  },
  "/team": {
    title: "Team & Sub-Accounts",
    description: "Invite people, set roles, and manage seats.",
    tips: [
      "Owners and Admins can invite by email — invites expire after 7 days",
      "Roles run Owner → Admin → Member → Viewer; you can only manage roles below your own",
      "Each member uses one seat; your plan sets how many you have",
    ],
    docsLink: "/docs/team",
    docsLabel: "Team & Sub-Accounts",
  },
  "/subscription": {
    title: "Subscription & Billing",
    description: "Your plan, limits, credit balance, and top-ups.",
    tips: [
      "Actions are covered by your plan or trial — credits are only used after it ends",
      "On the free plan, watch a short ad to add credits to your balance",
      "Upgrade any time to raise your lead, email, and team limits",
    ],
    docsLink: "/docs/credits",
    docsLabel: "Credits & Usage",
  },
  "/settings": {
    title: "Settings",
    description: "Manage your profile, webhook URL, and app preferences.",
    tips: [
      "Your webhook URL lets external tools send leads to LeadFlowX",
      "Click 'Show payload format' to see the exact JSON structure",
      "Set sender info here for AI-generated outreach emails",
    ],
    docsLink: "/docs/webhooks",
    docsLabel: "Webhooks & Integrations",
  },
  "/notifications": {
    title: "Notifications",
    description: "Everything that needs your attention — replies, high-intent leads, and system alerts.",
    tips: [
      "High-intent leads and new replies show up here in real time",
      "Link Telegram in Connected Accounts to also get these as chat messages",
      "Click a notification to jump straight to the related lead",
    ],
    docsLink: "/docs/getting-started",
    docsLabel: "Quick Start Guide",
  },
};

function getHelpForPath(pathname: string): PageHelp | null {
  // Try exact match first
  if (pageHelpMap[pathname]) return pageHelpMap[pathname];
  // Try prefix match (e.g., /leads/xxx → no help, /lead-capture/forms → lead-capture)
  for (const [path, help] of Object.entries(pageHelpMap)) {
    if (pathname.startsWith(path)) return help;
  }
  return null;
}

export function HelpPanel({ isOpen, onClose }: HelpPanelProps) {
  const pathname = usePathname();
  const help = getHelpForPath(pathname);

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 animate-fade-in" onClick={onClose} />
      )}

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 bottom-0 w-80 bg-surface-container border-l border-border-subtle z-50 transform transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">help</span>
              <h3 className="text-sm font-semibold">Help</h3>
            </div>
            <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors">
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {help ? (
              <>
                {/* Contextual help */}
                <div>
                  <h4 className="text-sm font-semibold mb-1">{help.title}</h4>
                  <p className="text-xs text-text-secondary">{help.description}</p>
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-2">Tips</p>
                  <ul className="space-y-2">
                    {help.tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-text-secondary">
                        <span className="material-symbols-outlined text-primary text-sm mt-0.5 shrink-0">check_circle</span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={help.docsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-primary-light hover:bg-primary/10 transition-colors"
                >
                  <span className="material-symbols-outlined text-base">menu_book</span>
                  <div>
                    <p className="font-semibold">Read the docs</p>
                    <p className="text-text-secondary">{help.docsLabel}</p>
                  </div>
                  <span className="material-symbols-outlined text-sm ml-auto">arrow_forward</span>
                </Link>
              </>
            ) : (
              <div className="text-center py-8">
                <span className="material-symbols-outlined text-3xl text-text-secondary/40 mb-2">help</span>
                <p className="text-sm text-text-secondary">Need help?</p>
                <p className="text-xs text-text-secondary/60 mt-1">Check our documentation</p>
              </div>
            )}

            {/* General links */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-2">Resources</p>
              <div className="space-y-1">
                {[
                  { href: "/docs/getting-started", label: "Quick Start", icon: "rocket_launch" },
                  { href: "/docs/webhooks", label: "Webhooks", icon: "webhook" },
                  { href: "/docs/api-reference", label: "API Reference", icon: "code" },
                  { href: "/docs/faq", label: "FAQ", icon: "help" },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-base">{link.icon}</span>
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
