// ─── Email Template Variables & Rendering ────────────────────────────────────
//
// Shared helper for substituting {{token}} placeholders in email subjects and
// bodies with real lead/sender data before an email is wrapped and sent.
//
// Used by the per-lead send path (src/app/api/leads/[id]/send-email/route.ts)
// and surfaced to users in the Settings → Templates editor and the lead
// composer so they can write their own templates with a documented token set.

// ─── Token catalog ───────────────────────────────────────────────────────────
// The user-facing list of variables a template author may use. Keep this in
// sync with buildTemplateVars() below — the legend shown in the UI reads from
// TEMPLATE_VARIABLES, and rendering resolves the same keys.

export interface TemplateVariable {
  token: string; // e.g. "{{firstName}}"
  label: string;
  description: string;
}

export const TEMPLATE_VARIABLES: TemplateVariable[] = [
  { token: "{{name}}", label: "Full name", description: "The lead's full name" },
  { token: "{{firstName}}", label: "First name", description: "First word of the lead's name" },
  { token: "{{company}}", label: "Company", description: "The lead's company" },
  { token: "{{title}}", label: "Job title", description: "The lead's role or title" },
  { token: "{{email}}", label: "Email", description: "The lead's email address" },
  { token: "{{location}}", label: "Location", description: "The lead's location, if known" },
  { token: "{{industry}}", label: "Industry", description: "The lead's industry, if known" },
  { token: "{{senderName}}", label: "Your name", description: "Your sender name" },
  { token: "{{senderTitle}}", label: "Your title", description: "Your sender title" },
  { token: "{{senderCompany}}", label: "Your company", description: "Your company name" },
];

// ─── Rendering ────────────────────────────────────────────────────────────────

export interface TemplateVarSource {
  name?: string | null;
  email?: string | null;
  company?: string | null;
  title?: string | null;
  location?: string | null;
  industry?: string | null;
  senderName?: string | null;
  senderTitle?: string | null;
  senderCompany?: string | null;
}

/** Derive the concrete token → value map from a lead + sender profile. */
export function buildTemplateVars(source: TemplateVarSource): Record<string, string> {
  const fullName = (source.name || "").trim();
  const firstName = fullName ? fullName.split(/\s+/)[0] : "";
  return {
    name: fullName,
    firstName,
    company: (source.company || "").trim(),
    title: (source.title || "").trim(),
    email: (source.email || "").trim(),
    location: (source.location || "").trim(),
    industry: (source.industry || "").trim(),
    senderName: (source.senderName || "").trim(),
    senderTitle: (source.senderTitle || "").trim(),
    senderCompany: (source.senderCompany || "").trim(),
  };
}

/** Escape a substituted value for safe insertion into HTML. */
function escapeHtmlValue(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/**
 * Replace {{token}} placeholders in `text` with values from `vars`.
 *
 * `opts.escapeValues` controls output escaping of the SUBSTITUTED VALUES only
 * (never the surrounding template text):
 *  - `true`  → HTML-escape each value. Use when the template is HTML (an email
 *    body) so a lead field like `<img onerror=...>` can't inject markup. This
 *    is the durable defense-in-depth for the email sink even if a bad value
 *    somehow reached storage.
 *  - `false` (default) → no escaping. Use for plain-text contexts (email
 *    subject lines) where entities would render literally.
 *
 * Only the interpolated value is escaped; the author's own template HTML is
 * left intact, so tags they wrote still work.
 */
export function renderTemplate(
  text: string | null | undefined,
  vars: Record<string, string>,
  opts: { escapeValues?: boolean } = {},
): string {
  if (!text) return "";

  // Normalize the var map to lowercase, alphanumeric-only keys so that
  // firstName / first_name / FIRST NAME all collapse to the same lookup.
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars)) {
    normalized[key.toLowerCase().replace(/[^a-z0-9]/g, "")] = value ?? "";
  }

  return text.replace(/\{\{\s*([\w\s]+?)\s*\}\}/g, (match, rawToken: string) => {
    // Preserve the reserved unsubscribe token — it's substituted later, at
    // send time, in email-sender.ts against the real per-recipient URL.
    if (/^\s*unsubscribeurl\s*$/i.test(rawToken)) return match;
    const key = rawToken.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!(key in normalized)) return match;
    const value = normalized[key];
    return opts.escapeValues ? escapeHtmlValue(value) : value;
  });
}

// ─── Worked example (shown to users as a starting point) ──────────────────────
// A read-only starter template demonstrating the token set in a realistic
// outreach email. Surfaced in the Templates editor empty state and the AI
// generator so a user can see exactly how custom templates work.

export const EXAMPLE_TEMPLATE = {
  templateName: "Example — Intro outreach",
  subject: "Quick question about {{company}}",
  body: [
    "Hi {{firstName}},",
    "",
    "I came across {{company}} and noticed you lead as {{title}} — I work with teams in {{industry}} on turning inbound interest into booked calls without the manual follow-up.",
    "",
    "Would a short chat next week be worth 15 minutes of your time?",
    "",
    "Best,",
    "{{senderName}}",
    "{{senderTitle}}, {{senderCompany}}",
  ].join("\n"),
} as const;
