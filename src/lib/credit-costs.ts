/**
 * Credit cost table + a hardened resolver for how many credits an action costs.
 *
 * Kept dependency-free (no Prisma / Next imports) so the pure validation logic is
 * unit-testable in isolation and can be shared by any route that meters credits.
 */

// Credit costs for different actions
export const CREDIT_COSTS = {
  GET_LEADS: 1,           // View leads list
  ENRICH_LEAD: 5,         // AI enrichment
  SEND_EMAIL: 2,          // Send an email
  SEND_SEQUENCE: 3,       // Send email via sequence
  CREATE_LEAD: 1,         // Create a new lead
  WEB_CRAWL: 10,          // Web crawling for data
  AI_SCORING: 3,          // AI intent scoring
  EMAIL_ANALYSIS: 2,      // Analyze email replies
  WORKFLOW_RUN: 5,        // Run a workflow
  API_CALL: 1,            // API calls
  BULK_ENRICH: 50,        // Bulk enrichment (100 leads)
  SEND_EMAIL_VIA_WORKFLOW: 2, // Send email via workflow
  ENRICH_LEAD_VIA_API: 5,     // Enrich via API
  BULK_SEND_EMAIL: 10,        // Bulk email send (10 emails)
  AI_RESEARCH: 15,            // AI research on lead
  EXPORT_LEADS: 3,            // Export leads to CSV
  DUPLICATE_CHECK: 1,         // Check for duplicate leads
  LEAD_SCORING: 2,            // Manual lead scoring
  TAG_LEAD: 1,                // Add tag to lead
  UPDATE_LEAD_STATUS: 1,      // Update lead status
  CREATE_CAMPAIGN: 10,        // Create a new campaign
  SEND_INVITE: 2,             // Send invitation to team member
  MANAGE_TEAM: 5,             // Manage team settings
  VIEW_ANALYTICS: 1,          // View analytics dashboard
  GENERATE_REPORT: 5,         // Generate custom report
  SCHEDULE_EMAIL: 1,          // Schedule email for later
  CREATE_TEMPLATE: 2,         // Create email template
  USE_AI_DRAFT: 3,            // Use AI to draft email
  ANALYZE_SENTIMENT: 2,       // Analyze email sentiment
  TRACK_ENGAGEMENT: 1,        // Track email engagement
  MANAGE_PIPELINE: 5,         // Manage pipeline stages
  IMPORT_LEADS: 10,           // Import leads from CSV
  EXPORT_PIPELINE: 5,         // Export pipeline data
  BULK_UPDATE_LEADS: 20,      // Bulk update leads
  CREATE_SEQUENCE: 5,         // Create email sequence
  RUN_AUTOMATION: 3,          // Run automation rule
  INTEGRATION_WEBHOOK: 2,     // Webhook integration
  SCHEDULE_MEETING: 3,        // Book a meeting/call with a lead
  API_RATE_LIMIT_EXCEEDED: 100, // Rate limit exceeded
} as const;

export type CreditActionType = keyof typeof CREDIT_COSTS;

/**
 * Resolve how many credits to consume for an action.
 *
 * SECURITY (SEC-007): a client MAY override the table cost via `requested`, but
 * that value MUST be a positive integer. A negative or zero value previously
 * flowed straight into a Prisma `{ decrement }`, and decrementing by a negative
 * number ADDS to the balance — i.e. an attacker could mint unlimited credits by
 * POSTing `{ actionType, credits: -100000 }`. We reject any non-positive /
 * non-integer / non-finite override here so the balance can only ever go down.
 *
 * Throws on an invalid explicit amount (caller should map to HTTP 400). When no
 * override is supplied, falls back to the table cost (0 for unknown actions).
 */
export function resolveCreditsToConsume(
  actionType: string,
  requested?: unknown,
): number {
  if (requested !== undefined && requested !== null) {
    if (
      typeof requested !== "number" ||
      !Number.isInteger(requested) ||
      requested <= 0
    ) {
      throw new Error("`credits` must be a positive integer");
    }
    return requested;
  }
  return CREDIT_COSTS[actionType as CreditActionType] ?? 0;
}
