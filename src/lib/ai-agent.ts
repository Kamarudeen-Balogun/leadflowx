import { smartCrawl, extractCompanyInfo } from "./crawler";
import { prisma } from "./prisma";
import { decrypt } from "./encryption";
import { safeFetch } from "./safe-fetch";
import { getAdapter, requiresSsrfGuard, type AiRequest } from "./ai/adapters";
import { AiError, classifyAiFailure, classifyThrownAiError, logAiFailure } from "./ai/errors";
import type { AiCallConfig, AiProviderKind, ChatMessage, ReasoningLevel } from "./ai/types";

// Platform-level provider from env (OpenAI-compatible). Present only when the
// operator has funded/configured it; otherwise each org must bring its own
// provider (Agents → AI Engine). No trailing-slash normalization here — the
// openai adapter's URL builder accepts both a root and a full endpoint.
const AGENT_MODEL = process.env.AGENT_MODEL || "";
const AGENT_API_KEY = process.env.AGENT_API_KEY || "";
const AGENT_BASE_URL_RAW = process.env.AGENT_BASE_URL || "";

const MAX_AI_RETRIES = 2;
const AI_RETRY_DELAY_MS = 1000;
const AI_TIMEOUT_MS = 120_000; // 2 min for a full completion

export interface CallAIOptions {
  /** Org whose saved provider (+ fallback mode) should serve this call. */
  organizationId?: string;
  /** Retries per provider on transient (5xx / timeout / network) failures. */
  retries?: number;
  /** External abort, composed with the per-call timeout. */
  signal?: AbortSignal;
  /** Per-request timeout; defaults to 120s. */
  timeoutMs?: number;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The env "platform" provider, or null when unconfigured. */
function platformConfig(): AiCallConfig | null {
  if (!AGENT_API_KEY || !AGENT_BASE_URL_RAW) return null;
  return {
    kind: "openai",
    apiKey: AGENT_API_KEY,
    baseUrl: AGENT_BASE_URL_RAW,
    model: AGENT_MODEL,
    temperature: 0.7,
    maxTokens: 2048,
    source: "platform",
    label: "Platform",
  };
}

/** Whether the operator-funded platform provider is available as a fallback. */
export function isPlatformAiConfigured(): boolean {
  return platformConfig() !== null;
}

/**
 * Resolve the ordered provider chain for a call. With no org (callers not yet
 * threaded) it returns the platform provider only, preserving prior behavior.
 * With an org it loads the active saved provider and orders it against the
 * platform per the row's `mode`:
 *   (none active) → [platform]        own not set → platform only
 *   only          → [own]             own only (re-enables AI without platform)
 *   primary       → [own, platform]   own first, platform fallback
 *   fallback      → [platform, own]   platform first, own fallback
 * Unconfigured entries are dropped; an empty result ⇒ callers see not_configured.
 */
export async function resolveAiChain(organizationId?: string): Promise<AiCallConfig[]> {
  const platform = platformConfig();
  if (!organizationId) return platform ? [platform] : [];

  let own: AiCallConfig | null = null;
  let mode = "only";
  try {
    const row = await prisma.aiProvider.findFirst({
      where: { organizationId, isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    if (row) {
      mode = row.mode || "only";
      try {
        own = {
          kind: row.provider as AiProviderKind,
          apiKey: decrypt(row.apiKey),
          baseUrl: row.baseUrl,
          model: row.model,
          temperature: row.temperature,
          maxTokens: row.maxTokens,
          reasoningLevel: (row.reasoningLevel as ReasoningLevel | null) ?? null,
          azureApiVersion: row.azureApiVersion,
          azureDeployment: row.azureDeployment,
          source: "own",
          label: row.label,
        };
      } catch (e) {
        // A key that won't decrypt (rotated ENCRYPTION_KEY / corrupt row) must
        // not kill the platform fallback — log and treat own as unusable.
        console.error("[ai] could not decrypt org provider key:", e instanceof Error ? e.message : e);
      }
    }
  } catch (e) {
    console.error("[ai] failed to load org AI provider:", e instanceof Error ? e.message : e);
  }

  if (!own) return platform ? [platform] : [];
  if (mode === "primary") return platform ? [own, platform] : [own];
  if (mode === "fallback") return platform ? [platform, own] : [own];
  return [own]; // "only" (and any unknown mode) → own only
}

/**
 * Provider-agnostic chat completion. Resolves the org's provider chain, tries
 * each provider in order (retrying transient failures per provider), and throws
 * a typed, friendly `AiError` — NEVER a raw provider body. `parseJSON` + every
 * sibling helper below funnels through here.
 */
export async function callAI(messages: ChatMessage[], opts: CallAIOptions = {}): Promise<string> {
  const chain = await resolveAiChain(opts.organizationId);
  if (chain.length === 0) throw new AiError("not_configured");

  const retries = opts.retries ?? MAX_AI_RETRIES;
  const timeoutMs = opts.timeoutMs ?? AI_TIMEOUT_MS;

  let lastError: AiError = new AiError("not_configured");
  for (const cfg of chain) {
    try {
      return await callOneProvider(cfg, messages, { retries, timeoutMs, signal: opts.signal });
    } catch (e) {
      const err = e instanceof AiError ? e : classifyThrownAiError(e);
      logAiFailure(`${cfg.kind}/${cfg.source ?? "own"}`, err);
      lastError = err;
      // fall through to the next provider in the chain
    }
  }
  throw lastError;
}

/**
 * Run ONE completion against a single explicit provider config — used by the
 * "Test my AI" route to validate an arbitrary (possibly unsaved) provider
 * without touching the org's resolution chain. Short timeout, no retries, so the
 * caller gets fast first-attempt feedback. Goes through the same adapter + SSRF
 * guard (`requiresSsrfGuard`) as real calls, and throws a friendly `AiError`.
 */
export async function testAiProvider(
  cfg: AiCallConfig,
  opts: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ content: string }> {
  const content = await callOneProvider(
    cfg,
    [
      { role: "system", content: "You are a connection test. Reply with a short, friendly greeting." },
      { role: "user", content: "Say hello in one short sentence." },
    ],
    { retries: 0, timeoutMs: opts.timeoutMs ?? 15_000, signal: opts.signal },
  );
  return { content };
}

/**
 * POST a built adapter request and return the raw Response. User-supplied
 * endpoints (custom / self-hosted) go through safeFetch (SSRF guard, redirect
 * refusal, own timeout); known vendor hosts use plain fetch with an AbortController
 * bounded by `timeoutMs` and composable with an external `signal`.
 */
function doFetch(
  req: AiRequest,
  useSafe: boolean,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const headers = { "Content-Type": "application/json", ...req.headers };
  const body = JSON.stringify(req.body);
  if (useSafe) {
    // SSRF-guarded: validates the URL, blocks private/loopback/metadata hosts,
    // refuses redirects, and bounds the request with its own timeout.
    return safeFetch(req.url, { method: "POST", headers, body }, { timeoutMs });
  }
  return plainFetch(req.url, headers, body, timeoutMs, signal);
}

/** Plain fetch with a timeout AbortController composed with an external signal. */
async function plainFetch(
  url: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) signal.addEventListener("abort", onAbort);
  try {
    return await fetch(url, { method: "POST", headers, body, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

/** One provider attempt with per-provider transient retries. Throws `AiError`. */
async function callOneProvider(
  cfg: AiCallConfig,
  messages: ChatMessage[],
  opts: { retries: number; timeoutMs: number; signal?: AbortSignal },
): Promise<string> {
  const adapter = getAdapter(cfg.kind);
  const req = adapter.buildRequest(cfg, messages);
  const useSafe = requiresSsrfGuard(cfg);

  for (let attempt = 1; attempt <= opts.retries + 1; attempt++) {
    let response: Response;
    try {
      response = await doFetch(req, useSafe, opts.timeoutMs, opts.signal);
    } catch (e) {
      const err = classifyThrownAiError(e);
      if (err.retryable && attempt <= opts.retries) {
        await sleep(AI_RETRY_DELAY_MS * attempt);
        continue;
      }
      throw err;
    }

    if (!response.ok) {
      const rawBody = await response.text().catch(() => "");
      const err = classifyAiFailure(response.status, rawBody, cfg.kind);
      if (err.retryable && attempt <= opts.retries) {
        await sleep(AI_RETRY_DELAY_MS * attempt);
        continue;
      }
      throw err;
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new AiError("empty", { detail: "provider returned non-JSON" });
    }
    const content = adapter.parseContent(json);
    if (content) return content;

    if (attempt <= opts.retries) {
      await sleep(AI_RETRY_DELAY_MS * attempt);
      continue;
    }
    throw new AiError("empty");
  }
  // Unreachable — the loop always returns or throws.
  throw new AiError("server", { detail: "retry loop exhausted" });
}

function parseJSON(response: string): any {
  const cleaned = response.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch {}
    }
    return null;
  }
}

function guessCompanyDomain(company: string): string | null {
  const cleaned = company.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!cleaned || cleaned.length < 2) return null;
  return `https://www.${cleaned}.com`;
}

// =============================================
// LEAD DATA TYPE — all fields the AI can use
// =============================================

export interface LeadInput {
  name: string;
  company: string;
  email: string;
  title?: string;
  linkedin?: string;
  bio?: string;
  notes?: string;
  industry?: string;
  companySize?: string;
  companyWebsite?: string;
  interests?: string;
  phone?: string;
  location?: string;
}

function buildLeadProfile(lead: LeadInput): string {
  const parts: string[] = [];

  parts.push(`PERSON: ${lead.name}${lead.title ? `, ${lead.title}` : ""}`);
  if (lead.company) parts.push(`COMPANY: ${lead.company}`);
  if (lead.industry) parts.push(`INDUSTRY: ${lead.industry}`);
  if (lead.companySize) parts.push(`COMPANY SIZE: ${lead.companySize}`);
  if (lead.location) parts.push(`LOCATION: ${lead.location}`);
  if (lead.bio) parts.push(`LEAD BIO: ${lead.bio}`);
  if (lead.interests) parts.push(`INTERESTS: ${lead.interests}`);
  if (lead.linkedin) parts.push(`LINKEDIN: ${lead.linkedin}`);
  if (lead.notes) parts.push(`NOTES: ${lead.notes}`);

  return parts.join("\n");
}

// =============================================
// ENRICHMENT — Research + AI analysis
// =============================================

export async function enrichLead(leadData: LeadInput, organizationId?: string): Promise<{
  contextSummary: string;
  signals: string[];
  researchData: string;
}> {
  // Overall deadline budget. Deep research runs synchronously inside a single
  // request bounded by Vercel's 60s function cap; each AI call and the crawl are
  // individually bounded, and before the expensive second call we check what's
  // left. Invariant: this function never runs past ~52s and always resolves to a
  // typed result or throws a typed AiError — it never hangs into a 504.
  const start = Date.now();
  const DEADLINE_MS = 52_000;
  const remainingBudget = () => DEADLINE_MS - (Date.now() - start);

  let websiteContent = "";
  let companyInfo: ReturnType<typeof extractCompanyInfo> = {};
  let crawledUrl = "";

  // Step 1: Try AI enrichment with available data FIRST (no crawling)
  // This saves Modal costs — only crawl if AI needs more data
  const initialResult = await callAI([
    {
      role: "system",
      content: `You are a senior B2B sales intelligence researcher. Analyze the lead data provided and produce actionable intelligence.

If you have enough information to write a detailed analysis (4-6 sentences), do so. If the data is too sparse (e.g., only name and email), respond with: {"needsMoreData": true, "reason": "brief explanation"}

Otherwise respond with: {"contextSummary": "...", "signals": ["...", "..."], "researchData": "...", "needsMoreData": false}`,
    },
    {
      role: "user",
      content: `Analyze this lead:
Name: ${leadData.name}
Title: ${leadData.title || "Unknown"}
Company: ${leadData.company || "Unknown"}
Email: ${leadData.email}
${leadData.linkedin ? `LinkedIn: ${leadData.linkedin}` : ""}
${leadData.bio ? `Bio: ${leadData.bio}` : ""}
${leadData.industry ? `Industry: ${leadData.industry}` : ""}
${leadData.companySize ? `Company Size: ${leadData.companySize}` : ""}
${leadData.interests ? `Interests: ${leadData.interests}` : ""}
${leadData.notes ? `Notes: ${leadData.notes}` : ""}`,
    },
  ], { organizationId, timeoutMs: 15_000 });

  // Safe parse — a literal `null` or a non-object from the model must not throw.
  // The old inline `JSON.parse` + `parsed.needsMoreData` deref crashed on `null`.
  const rawTriage = parseJSON(initialResult);
  const triage = rawTriage && typeof rawTriage === "object" ? rawTriage : null;
  if (
    triage &&
    !triage.needsMoreData &&
    typeof triage.contextSummary === "string" &&
    triage.contextSummary.length > 50
  ) {
    return {
      contextSummary: triage.contextSummary,
      signals: Array.isArray(triage.signals) ? triage.signals : [],
      researchData: typeof triage.researchData === "string" ? triage.researchData : "",
    };
  }

  // AI needs more data — now crawl the website. A crawler failure must never
  // kill enrichment: catch it and proceed with whatever data we already have.
  const domain = leadData.companyWebsite
    ? (leadData.companyWebsite.startsWith("http") ? leadData.companyWebsite : `https://${leadData.companyWebsite}`)
    : guessCompanyDomain(leadData.company);

  if (domain) {
    try {
      const crawlResult = await smartCrawl(domain, leadData.company);
      if (crawlResult.success && crawlResult.markdown) {
        websiteContent = crawlResult.markdown.slice(0, 4000);
        crawledUrl = crawlResult.url || domain;
        companyInfo = extractCompanyInfo(crawlResult.markdown);
      }
    } catch (err) {
      console.error(
        "[enrichLead] crawl failed, continuing without website data:",
        err instanceof Error ? err.message : err,
      );
    }
  }

  // Out of budget for the second (deep) AI call? Return the best-effort triage
  // result if it produced anything usable, otherwise surface a typed timeout.
  // Never risk running past the function cap into a 504.
  const remaining = remainingBudget();
  if (remaining < 6_000) {
    if (triage && typeof triage.contextSummary === "string" && triage.contextSummary.length > 30) {
      return {
        contextSummary: triage.contextSummary,
        signals: Array.isArray(triage.signals) ? triage.signals : [],
        researchData: typeof triage.researchData === "string" ? triage.researchData : "",
      };
    }
    throw new AiError("timeout", { detail: "enrichment deadline reached before deep analysis" });
  }

  // Step 2: Build the full research prompt with crawled data
  const websiteSection = websiteContent
    ? `\n\nCOMPANY WEBSITE CONTENT (from ${crawledUrl}):\n${websiteContent}`
    : "\n\n[Website not available — analyze based on provided data only]";

  const techSection = companyInfo.techStack?.length
    ? `\n\nDETECTED TECH STACK: ${companyInfo.techStack.join(", ")}`
    : "";

  const hiringSection = companyInfo.hiring
    ? "\n\nHIRING SIGNAL: Company appears to be actively hiring"
    : "";

  const productsSection = companyInfo.products?.length
    ? `\n\nPRODUCTS/SERVICES: ${companyInfo.products.join("; ")}`
    : "";

  // Step 3: Deep AI analysis with full data
  const result = await callAI([
    {
      role: "system",
      content: `You are a senior B2B sales intelligence researcher. Your job is to deeply analyze a lead and produce actionable intelligence that will be used to score their intent and write personalized outreach.

Analyze ALL available data and produce:

1. **contextSummary** (4-6 sentences): Who is this person? What does their company do? What are their likely pain points, current projects, or needs? What signals indicate they might be a good fit for our services? Be SPECIFIC — reference actual data from their website, their role, their industry, their bio.

2. **signals** (4-8 signal tags): Short phrases capturing key intelligence. Examples:
   - "Hiring Engineers" — if website mentions job openings
   - "Series A Funded" — if recent funding detected
   - "Tech Stack: React + AWS" — from website analysis
   - "Enterprise Buyer" — based on title/company size
   - "Pain Point: Scaling Infrastructure" — inferred from company stage
   - "Looking for Automation" — if website mentions manual processes
   - "Decision Maker" — C-level, VP, Director
   - "Budget Authority" — based on seniority
   - "Project: [specific project]" — if mentioned on website
   - "Potential Customer" — if they could use our product
   - "Needs to Hire" — if they're hiring for roles we fill

3. **researchData** (3-4 sentences): Raw factual findings from website research — what the company does, their size, industry, notable projects, clients, recent news, tech stack. This is factual, not interpretive.

Think about WHY this person would buy from us:
- Are they working on a project we can help with?
- Are they hiring for a role we could fill?
- Are they a potential customer for our product?
- Do they have a problem we can solve?
- Is their company growing and need our services?

Respond in valid JSON: {"contextSummary": "...", "signals": ["...", "..."], "researchData": "..."}`,
    },
    {
      role: "user",
      content: `Research this B2B lead:

${buildLeadProfile(leadData)}${techSection}${hiringSection}${productsSection}${websiteSection}

Provide deep, actionable intelligence. Be specific — don't be generic.`,
    },
  ], { organizationId, timeoutMs: Math.min(20_000, remaining) });

  const finalParsed = parseJSON(result);
  if (finalParsed && typeof finalParsed === "object") {
    return {
      contextSummary: finalParsed.contextSummary || "Analysis pending.",
      signals: Array.isArray(finalParsed.signals) ? finalParsed.signals : [],
      researchData: finalParsed.researchData || "",
    };
  }

  return {
    contextSummary: result.slice(0, 500) || "Analysis could not be parsed.",
    signals: [],
    researchData: "",
  };
}

// =============================================
// INTENT SCORING — Evidence-based
// =============================================

export async function scoreIntent(leadData: {
  name: string;
  company: string;
  title?: string;
  contextSummary?: string;
  signals?: string[];
  researchData?: string;
  bio?: string;
  industry?: string;
  companySize?: string;
}, organizationId?: string): Promise<{ score: number; reasoning: string }> {
  const result = await callAI([
    {
      role: "system",
      content: `You are a B2B lead intent scorer. Analyze ALL available data and assign a score from 0-100.

SCORING FRAMEWORK:

**90-100 — Hot Lead (Act Now)**
- Direct buying signals: requested demo, filled pricing form, responded to outreach
- Decision maker (C-level, VP, Director) at a company that clearly needs our service
- Company is actively hiring for roles related to our offering
- Recent funding round = budget available
- Specific project or pain point we can solve
- Lead bio shows clear alignment with what we offer

**70-89 — Warm Lead (High Priority)**
- Good title fit (manager+ at relevant company)
- Company in our target market
- Some engagement signals
- Growing company (hiring, expanding)
- Tech stack overlap with our solution
- Industry alignment

**50-69 — Cool Lead (Nurture)**
- Relevant industry but unclear need
- Junior title but at good company
- Generic interest signals
- Company might benefit but no urgent trigger

**0-49 — Cold Lead (Low Priority)**
- No clear fit with our offering
- Wrong industry or company size
- No buying signals detected
- Student, job seeker, or competitor

IMPORTANT: Base your score on EVIDENCE, not assumptions. If data is limited, score conservatively (40-55 range).

Respond in JSON: {"score": 85, "reasoning": "Specific evidence-based explanation"}`,
    },
    {
      role: "user",
      content: `Score this lead:

Name: ${leadData.name}
Title: ${leadData.title || "Unknown"}
Company: ${leadData.company || "Unknown"}
${leadData.industry ? `Industry: ${leadData.industry}` : ""}
${leadData.companySize ? `Company Size: ${leadData.companySize}` : ""}
${leadData.bio ? `Bio: ${leadData.bio}` : ""}

AI Analysis: ${leadData.contextSummary || "No context"}
Signals: ${(leadData.signals || []).join(", ") || "None"}
Research: ${leadData.researchData || "No research data"}`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (parsed) {
    return {
      score: Math.min(100, Math.max(0, parsed.score || 50)),
      reasoning: parsed.reasoning || "",
    };
  }

  return { score: 50, reasoning: "Score could not be parsed." };
}

// =============================================
// OUTREACH DRAFTING — Hyper-personalized
// =============================================

export async function draftOutreach(leadData: {
  name: string;
  company: string;
  title?: string;
  contextSummary?: string;
  signals?: string[];
  researchData?: string;
  bio?: string;
  interests?: string;
  industry?: string;
  senderName?: string;
  senderTitle?: string;
  senderCompany?: string;
}, organizationId?: string): Promise<{ subject: string; body: string; confidence: number }> {
  const senderName = leadData.senderName || "User";
  const senderTitle = leadData.senderTitle || "Sales Representative";
  const senderCompany = leadData.senderCompany || "Company";

  const result = await callAI([
    {
      role: "system",
      content: `You are an elite B2B sales outreach specialist. Write a cold email that feels like it was written by someone who DID THEIR HOMEWORK.

RULES:
1. **Subject line** (under 50 chars): Reference something SPECIFIC — their company, a project, their industry challenge, something from their bio. NEVER use generic subjects like "Quick question" or "Following up".

2. **Opening** (1-2 sentences): Show you researched them. Reference their company's work, a specific challenge, their bio, or something from their website. Make them think "this person gets us."

3. **Value prop** (2-3 sentences): Connect THEIR specific situation to what we offer. Reference their project, their tech stack, their industry challenge. Don't list features — show how you solve THEIR problem.

4. **CTA** (1 sentence): Low-pressure, specific. Not "let's chat" — instead "Would a 15-min call next Tuesday work to walk through how [specific thing] could help [their company]?"

5. **Sign off**: ${senderName}, ${senderTitle} at ${senderCompany}

TONE: Professional but human. Like a smart colleague reaching out, not a salesperson. No buzzwords. No "I hope this email finds you well." No "synergy." No "leverage."

LENGTH: Under 200 words total. Busy people don't read long emails.

Respond in JSON: {"subject": "...", "body": "...", "confidence": 85}`,
    },
    {
      role: "user",
      content: `Write outreach for this lead:

${buildLeadProfile(leadData as LeadInput)}

WHAT WE LEARNED FROM RESEARCH:
${leadData.contextSummary || "Limited context"}

KEY SIGNALS: ${(leadData.signals || []).join(", ") || "None"}

RESEARCH FINDINGS:
${leadData.researchData || "No research data available"}

Write an email that shows we've done our homework. Reference SPECIFIC details about their company, their situation, or their needs.`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (parsed) {
    return {
      subject: parsed.subject || "Quick question",
      body: parsed.body || result,
      confidence: Math.min(100, Math.max(0, parsed.confidence || 70)),
    };
  }

  return { subject: "Quick question", body: result, confidence: 50 };
}

// =============================================
// WORKFLOW EMAIL GENERATION — Dynamic content
// =============================================

export interface WorkflowEmailContext {
  // Business context
  businessName: string;
  businessType: string;
  industry?: string;
  
  // Email context
  emailPurpose: string; // e.g., "welcome", "follow-up", "reminder", "offer"
  emailSequence: number; // 1st, 2nd, 3rd email in sequence
  totalEmails: number;
  
  // Lead context
  leadName?: string;
  leadEmail?: string;
  leadCompany?: string;
  leadTitle?: string;
  
  // Additional context
  previousEmails?: string[]; // Summary of previous emails sent
  customInstructions?: string;
}

/**
 * Generate personalized email content for workflow templates
 * This replaces hardcoded email templates with AI-generated content
 */
export async function generateWorkflowEmail(context: WorkflowEmailContext, organizationId?: string): Promise<{
  subject: string;
  body: string;
  preview: string;
}> {
  const result = await callAI([
    {
      role: "system",
      content: `You are an expert email copywriter for ${context.businessType || 'a business'} named "${context.businessName}".
      
Your task is to write a ${context.emailPurpose} email that feels personal, professional, and engaging.

EMAIL WRITING RULES:
1. **Subject line** (under 60 chars): Make it compelling and specific. Avoid spam words like "Free", "Act Now", "Limited Time".
2. **Opening**: Personal and warm. Use the recipient's name if available.
3. **Body**: Clear value proposition, specific to the email purpose. Keep it concise (under 200 words).
4. **Closing**: Professional sign-off with the business name.
5. **Call-to-action**: One clear next step (reply, book call, visit link, etc.)

TONE GUIDELINES:
- Professional but conversational
- No buzzwords or jargon
- Focus on value to the recipient
- Build trust, don't sell hard

EMAIL PURPOSE CONTEXT:
- welcome: First impression, set expectations, provide value
- follow-up: Check in, provide additional value, gentle reminder
- reminder: Time-sensitive, urgent but not pushy
- offer: Special promotion or upgrade, create urgency
- feedback: Request input, show you care about their experience
- renewal: Remind of expiring benefit, offer incentive to continue

Respond in JSON: {"subject": "...", "body": "...", "preview": "..."}

The "preview" should be a 1-2 sentence summary of what the email is about (shown in inbox preview).`,
    },
    {
      role: "user",
      content: `Write a ${context.emailPurpose} email for ${context.businessName} (${context.businessType}).

EMAIL SEQUENCE: This is email ${context.emailSequence} of ${context.totalEmails} in the sequence.

RECIPIENT:
${context.leadName ? `Name: ${context.leadName}` : 'Name: [First Name]'}
${context.leadCompany ? `Company: ${context.leadCompany}` : ''}
${context.leadTitle ? `Title: ${context.leadTitle}` : ''}

${context.previousEmails?.length ? `PREVIOUS EMAILS SENT:\n${context.previousEmails.map((e, i) => `${i + 1}. ${e}`).join('\n')}` : ''}

${context.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${context.customInstructions}` : ''}

Write an engaging, personalized email that achieves the goal of "${context.emailPurpose}".`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (parsed) {
    return {
      subject: parsed.subject || `Update from ${context.businessName}`,
      body: parsed.body || result,
      preview: parsed.preview || parsed.body?.slice(0, 100) || '',
    };
  }

  return {
    subject: `Update from ${context.businessName}`,
    body: result,
    preview: result.slice(0, 100),
  };
}

/**
 * Generate a complete workflow email sequence
 * Returns all emails for a workflow at once
 */
export async function generateWorkflowSequence(params: {
  businessName: string;
  businessType: string;
  industry?: string;
  workflowType: string; // e.g., "onboarding", "renewal", "follow-up"
  numberOfEmails: number;
  customInstructions?: string;
}, organizationId?: string): Promise<Array<{ subject: string; body: string; delay: number; delayUnit: 'days' | 'hours' }>> {
  const result = await callAI([
    {
      role: "system",
      content: `You are an expert email sequence designer for ${params.businessType} businesses.

Create a ${params.numberOfEmails}-email sequence for "${params.workflowType}" workflow.

SEQUENCE DESIGN RULES:
1. Each email should have a clear purpose and build on the previous
2. Space emails appropriately (typically 1-7 days apart)
3. Vary the content - don't repeat the same message
4. Each email should provide value, not just sell
5. Include clear CTAs that progress the relationship

EMAIL TYPES BY WORKFLOW:
- onboarding: Welcome → Getting started → Tips/resources → Check-in → Upgrade offer
- renewal: Reminder (30 days) → Reminder (14 days) → Final reminder (7 days) → Last chance
- follow-up: Introduction → Value add → Case study → Check-in → Final outreach
- feedback: Thank you → Request feedback → Incentive → Reminder

Respond in JSON array format:
[
  {
    "subject": "Email subject",
    "body": "Full email body with {{name}} and {{company}} placeholders",
    "delay": 0,
    "delayUnit": "days"
  },
  ...
]

The first email should have delay: 0 (sent immediately).`,
    },
    {
      role: "user",
      content: `Create a ${params.numberOfEmails}-email sequence for:

BUSINESS: ${params.businessName}
TYPE: ${params.businessType}
${params.industry ? `INDUSTRY: ${params.industry}` : ''}

WORKFLOW TYPE: ${params.workflowType}

${params.customInstructions ? `ADDITIONAL INSTRUCTIONS:\n${params.customInstructions}` : ''}

Generate the complete email sequence with appropriate spacing between emails.`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (Array.isArray(parsed)) {
    return parsed.map((email: any) => ({
      subject: email.subject || 'Update',
      body: email.body || '',
      delay: email.delay || 0,
      delayUnit: email.delayUnit || 'days',
    }));
  }

  // Fallback: return a single email
  return [{
    subject: `Update from ${params.businessName}`,
    body: result,
    delay: 0,
    delayUnit: 'days' as const,
  }];
}

// =============================================
// REPLY DRAFTING — respond to an inbound message
// =============================================

export async function draftReply(params: {
  lead: LeadInput & { pipelineStage?: string; intentScore?: number };
  inboundMessage: string;
  inboundSubject?: string;
  senderName?: string;
  senderTitle?: string;
  senderCompany?: string;
}, organizationId?: string): Promise<{ subject: string; body: string }> {
  const { lead, inboundMessage } = params;
  const senderName = params.senderName || "User";
  const senderTitle = params.senderTitle || "Sales Representative";
  const senderCompany = params.senderCompany || "Company";

  const result = await callAI([
    {
      role: "system",
      content: `You are an elite B2B sales rep writing a REPLY to a message a lead just sent you. You are responding to THEIR message — read it carefully and answer what they actually said.

RULES:
1. **Address their message directly** — answer their questions, acknowledge their concerns, match their tone. If they asked about pricing, address pricing. If they raised an objection, handle it. If they're interested, move toward a concrete next step.
2. **Subject line**: reply-style — reuse or lightly adapt their subject (a "Re:" style is fine). Keep it under 60 chars.
3. **Body** (under 180 words): human, specific, no filler. No "I hope this email finds you well." No buzzwords. Reference the specifics of what they wrote.
4. **CTA**: one clear, low-pressure next step that fits where the conversation is (book a call, answer a follow-up question, send a resource).
5. **Sign off**: ${senderName}, ${senderTitle} at ${senderCompany}.

Respond in JSON: {"subject": "...", "body": "..."}`,
    },
    {
      role: "user",
      content: `LEAD:
${buildLeadProfile(lead)}
${lead.pipelineStage ? `PIPELINE STAGE: ${lead.pipelineStage}` : ""}

WHAT WE KNOW (research):
${lead.notes || "Limited context"}

THE MESSAGE THEY SENT US${params.inboundSubject ? ` (subject: "${params.inboundSubject}")` : ""}:
"""
${inboundMessage}
"""

Write a reply that directly answers their message and moves the conversation forward.`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (parsed && (parsed.subject || parsed.body)) {
    return {
      subject: parsed.subject || (params.inboundSubject ? `Re: ${params.inboundSubject}` : "Re: your message"),
      body: parsed.body || result,
    };
  }

  return {
    subject: params.inboundSubject ? `Re: ${params.inboundSubject}` : "Re: your message",
    body: result,
  };
}

// =============================================
// NEXT-ACTION SUGGESTION — what to do next with this lead
// =============================================

export async function suggestNextAction(params: {
  lead: LeadInput & { pipelineStage?: string; intentScore?: number };
  lastReply?: { body: string; sentiment?: string | null; createdAt?: string } | null;
  hasOpenDraft?: boolean;
  daysSinceLastActivity?: number | null;
}, organizationId?: string): Promise<{ action: string; reason: string }> {
  const { lead } = params;

  const result = await callAI([
    {
      role: "system",
      content: `You are a B2B sales strategist. Given a lead's current state, recommend the single best NEXT ACTION the rep should take. Be concrete and actionable — a rep should be able to do it immediately.

Good actions look like: "Send a follow-up email", "Book a discovery call", "Reply to their question about pricing", "Wait 3 days then nudge", "Move to closed-lost", "Ask for the technical decision-maker".

Respond in JSON: {"action": "short imperative (under 8 words)", "reason": "one sentence explaining why, referencing their specific situation"}`,
    },
    {
      role: "user",
      content: `LEAD STATE:
${buildLeadProfile(lead)}
PIPELINE STAGE: ${lead.pipelineStage || "unknown"}
INTENT SCORE: ${lead.intentScore ?? "unknown"}/100
${params.daysSinceLastActivity != null ? `DAYS SINCE LAST ACTIVITY: ${params.daysSinceLastActivity}` : ""}
${params.hasOpenDraft ? "There is an unsent outreach draft ready." : ""}
${params.lastReply ? `THEIR LAST REPLY (${params.lastReply.sentiment || "unknown sentiment"}):\n"""\n${params.lastReply.body.slice(0, 800)}\n"""` : "No replies received yet."}

What is the single best next action?`,
    },
  ], { organizationId });

  const parsed = parseJSON(result);
  if (parsed && parsed.action) {
    return {
      action: String(parsed.action).slice(0, 80),
      reason: String(parsed.reason || "").slice(0, 300),
    };
  }

  return { action: "Review this lead", reason: result.slice(0, 200) };
}
