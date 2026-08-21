// ─────────────────────────────────────────────────────────────────────────────
// Shared grouped navigation model.
//
// Single source of truth consumed by BOTH the desktop sidebar
// (`src/components/layout/Sidebar.tsx`) and the mobile "More" drawer, so the
// two never drift apart.
//
// Hierarchy (top → bottom, most-used first):
//   Workspace  — the core daily surfaces (also the mobile bottom-nav quick set)
//   Outreach   — how you reach leads: chat, email, meetings
//   Tools      — lead-ops utilities
//   Account    — settings, billing, integrations, and session actions (bottom)
//
// NOTE: the admin-only "System Emails" surface has its OWN page at
// /flow/lifecycle-emails, exposed as an adminOnly item in the Account group
// (below) — no per-tab gating to get wrong. Non-admins never see it; the route
// and its APIs are admin-gated server-side.
// ─────────────────────────────────────────────────────────────────────────────

export type NavAction = "help" | "signout";

export interface NavLink {
  label: string;
  /** Present for route links. Omitted for action items (Help / Sign out). */
  href?: string;
  /** Material Symbols icon name. */
  icon: string;
  /** Small pill rendered on the right, e.g. "ACTIVE". */
  badge?: string;
  /** One-line description (used by the settings cards / tooltips). */
  description?: string;
  /** `data-tour` hook reused from the existing sidebar/onboarding tour. */
  tourId?: string;
  /** Only rendered when the current user is a platform admin. */
  adminOnly?: boolean;
  /** Only rendered for Organization accounts (hidden for Individual accounts). */
  orgOnly?: boolean;
  /** Part of the mobile bottom-nav quick set + the collapsed desktop icon bar. */
  quick?: boolean;
  /** Action items (Help / Sign out) have no href; the consumer wires the handler. */
  action?: NavAction;
}

export interface NavGroup {
  title: "Workspace" | "Outreach" | "Tools" | "Account";
  items: NavLink[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "dashboard", quick: true },
      { label: "Pipeline", href: "/pipeline", icon: "view_kanban", tourId: "nav-pipeline", quick: true },
      { label: "Workflows", href: "/workflows", icon: "account_tree", tourId: "nav-workflows", quick: true },
      { label: "AI Agents", href: "/agents", icon: "psychology", badge: "ACTIVE", tourId: "nav-agents", quick: true },
    ],
  },
  {
    title: "Outreach",
    items: [
      { label: "Chat", href: "/chat", icon: "chat", description: "Real-time chat for your whole organization", orgOnly: true },
      { label: "Email", href: "/email-setup", icon: "mail", description: "Email accounts, sending style, and custom templates" },
      { label: "Scheduling", href: "/scheduling", icon: "event", description: "Public booking page, availability, and meetings" },
    ],
  },
  {
    title: "Tools",
    items: [
      { label: "Lead Capture", href: "/lead-capture", icon: "qr_code_2", description: "Share a link, QR code, or embed form to capture leads" },
      { label: "Approval Queue", href: "/automation", icon: "approval", description: "Review and manage pending approval requests" },
      { label: "Audit Log", href: "/audit-log", icon: "history", description: "Track all actions and changes in your workspace" },
    ],
  },
  {
    // Account lives at the bottom: settings, billing, integrations, alerts,
    // then session actions.
    title: "Account",
    items: [
      { label: "Settings", href: "/settings", icon: "settings", tourId: "nav-settings", description: "Profile, KPI targets, notifications, and theme" },
      { label: "Team & Sub-Accounts", href: "/team", icon: "groups", description: "Invite team members, manage roles and permissions" },
      { label: "Subscription & Billing", href: "/subscription", icon: "payments", description: "Manage your plan and payment method" },
      { label: "Connected Accounts", href: "/connected-accounts", icon: "hub", description: "Manage LinkedIn, Twitter/X, Telegram and more" },
      { label: "Notifications", href: "/notifications", icon: "notifications", description: "View alerts for replies and sequence updates" },
      { label: "Analytics", href: "/flow/analytics", icon: "monitoring", description: "Platform analytics", adminOnly: true },
      { label: "Feedback", href: "/flow/feedback", icon: "forum", description: "Support requests and product feedback", adminOnly: true },
      { label: "Deletion Requests", href: "/flow/deletion-requests", icon: "person_remove", description: "Review account & data deletion requests", adminOnly: true },
      { label: "System Emails", href: "/flow/lifecycle-emails", icon: "campaign", description: "Lifecycle & marketing email controls", adminOnly: true },
      { label: "Help & Docs", icon: "help", action: "help" },
      { label: "Sign Out", icon: "logout", action: "signout" },
    ],
  },
];

/** The bottom-nav quick set (mobile) + collapsed desktop icon bar, in order. */
export const QUICK_LINKS: NavLink[] = NAV_GROUPS
  .flatMap((g) => g.items)
  .filter((i) => i.quick);
