/**
 * Shared notification presentation metadata.
 *
 * Single source of truth for how a notification `type` renders (icon + color),
 * where clicking it routes, and which high-level category it belongs to.
 * Imported by both the header dropdown (`NotificationPanel`) and the full
 * `/notifications` page so the two never drift apart.
 */

export const typeIcons: Record<string, string> = {
  unsubscribe: "mail_lock",
  intent: "trending_up",
  enrichment: "auto_awesome",
  outreach: "draft",
  high_intent: "trending_up",
  system: "settings_suggest",
  error: "error",
  reply_positive: "thumb_up",
  reply_negative: "thumb_down",
  reply_questions: "help",
  reply_received: "mail",
  duplicate_rejected: "block",
  duplicate_merged: "merge_type",
  new_lead: "person_add",
  workflow: "account_tree",
  email_sent: "send",
  email_failed: "error",
  lead_scored: "query_stats",
  lead_enriched: "psychology",
  draft_ready: "edit_note",
  telegram: "telegram",
  twitter: "group",
  linkedin: "work",
  credits_low: "account_balance_wallet",
  credits_added: "add_circle",
  subscription: "card_membership",
  ad_watched: "play_circle",
  reminder: "notifications_active",
};

export const typeColors: Record<string, string> = {
  unsubscribe: "bg-error/15 text-error",
  intent: "bg-success/15 text-success",
  high_intent: "bg-success/15 text-success",
  enrichment: "bg-ai-purple/15 text-ai-purple-light",
  outreach: "bg-primary/15 text-primary-light",
  system: "bg-surface-container-highest text-text-secondary",
  error: "bg-error/15 text-error",
  reply_positive: "bg-success/15 text-success",
  reply_negative: "bg-error/15 text-error",
  reply_questions: "bg-warning/15 text-warning",
  reply_received: "bg-primary/15 text-primary-light",
  duplicate_rejected: "bg-error/15 text-error",
  duplicate_merged: "bg-warning/15 text-warning",
  new_lead: "bg-success/15 text-success",
  workflow: "bg-ai-purple/15 text-ai-purple-light",
  email_sent: "bg-primary/15 text-primary-light",
  email_failed: "bg-error/15 text-error",
  lead_scored: "bg-ai-purple/15 text-ai-purple-light",
  lead_enriched: "bg-ai-purple/15 text-ai-purple-light",
  draft_ready: "bg-success/15 text-success",
  telegram: "bg-primary/15 text-primary-light",
  twitter: "bg-primary/15 text-primary-light",
  linkedin: "bg-primary/15 text-primary-light",
  credits_low: "bg-warning/15 text-warning",
  credits_added: "bg-success/15 text-success",
  subscription: "bg-primary/15 text-primary-light",
  ad_watched: "bg-success/15 text-success",
  reminder: "bg-warning/15 text-warning",
};

// Map notification types to their destination routes.
export const typeRoutes: Record<string, string> = {
  unsubscribe: "/settings",
  intent: "/pipeline",
  enrichment: "/pipeline",
  outreach: "/pipeline",
  high_intent: "/pipeline",
  system: "/settings",
  error: "/settings",
  reply_positive: "/pipeline",
  reply_negative: "/pipeline",
  reply_questions: "/pipeline",
  reply_received: "/pipeline",
  duplicate_rejected: "/pipeline?showDuplicates=true",
  duplicate_merged: "/pipeline?showDuplicates=true",
  new_lead: "/pipeline",
  workflow: "/workflows",
  email_sent: "/pipeline",
  email_failed: "/pipeline",
  lead_scored: "/pipeline",
  lead_enriched: "/pipeline",
  draft_ready: "/pipeline",
  telegram: "/settings",
  twitter: "/settings",
  linkedin: "/settings",
  credits_low: "/settings/subscription",
  credits_added: "/settings/subscription",
  subscription: "/settings/subscription",
  ad_watched: "/settings/subscription",
  reminder: "/pipeline",
};

/** Fallbacks for any type not present in the maps above. */
export const DEFAULT_ICON = typeIcons.system;
export const DEFAULT_COLOR = typeColors.system;
export const DEFAULT_ROUTE = "/pipeline";

export function iconForType(type: string): string {
  return typeIcons[type] || DEFAULT_ICON;
}

export function colorForType(type: string): string {
  return typeColors[type] || DEFAULT_COLOR;
}

export function routeForType(type: string): string {
  return typeRoutes[type] || DEFAULT_ROUTE;
}

// ── Categories ───────────────────────────────────────────────────────────────
// High-level buckets for the /notifications page filter tabs.

export type NotificationCategoryKey =
  | "all"
  | "replies"
  | "leads"
  | "emails"
  | "automation"
  | "social"
  | "billing"
  | "system";

export interface NotificationCategory {
  key: NotificationCategoryKey;
  label: string;
  icon: string;
  /** Notification types that belong to this category (empty for "all"). */
  types: string[];
}

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  { key: "all", label: "All", icon: "notifications", types: [] },
  {
    key: "replies",
    label: "Replies",
    icon: "mark_email_read",
    types: ["reply_positive", "reply_negative", "reply_questions", "reply_received"],
  },
  {
    key: "leads",
    label: "Leads",
    icon: "person_add",
    types: [
      "new_lead",
      "intent",
      "high_intent",
      "duplicate_rejected",
      "duplicate_merged",
      "lead_scored",
      "lead_enriched",
      "enrichment",
    ],
  },
  {
    key: "emails",
    label: "Emails",
    icon: "send",
    types: ["email_sent", "email_failed", "outreach", "draft_ready", "unsubscribe"],
  },
  {
    key: "automation",
    label: "Automation",
    icon: "account_tree",
    types: ["workflow", "reminder"],
  },
  {
    key: "social",
    label: "Social",
    icon: "share",
    types: ["telegram", "twitter", "linkedin"],
  },
  {
    key: "billing",
    label: "Billing",
    icon: "credit_card",
    types: ["credits_low", "credits_added", "subscription", "ad_watched"],
  },
  {
    key: "system",
    label: "System",
    icon: "settings_suggest",
    types: ["system", "error"],
  },
];

/** All types explicitly assigned to a non-"all" category. */
const CATEGORIZED_TYPES = new Set(
  NOTIFICATION_CATEGORIES.flatMap((c) => c.types)
);

/**
 * Resolve the category key for a notification type. Any type not explicitly
 * mapped falls into "system" so nothing is ever hidden from the filters.
 */
export function categoryForType(type: string): NotificationCategoryKey {
  for (const cat of NOTIFICATION_CATEGORIES) {
    if (cat.types.includes(type)) return cat.key;
  }
  return "system";
}

/** Whether a type matches the selected category ("all" matches everything). */
export function matchesCategory(type: string, category: NotificationCategoryKey): boolean {
  if (category === "all") return true;
  if (category === "system") {
    // System bucket also absorbs any unknown/uncategorized type.
    return !CATEGORIZED_TYPES.has(type) || categoryForType(type) === "system";
  }
  return categoryForType(type) === category;
}

/** Human-friendly relative time ("just now", "5m ago", "3d ago"). */
export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
