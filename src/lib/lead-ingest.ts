// ─── Canonical Lead Ingestion Pipeline ──────────────────────────────────────
//
// Single source of truth for turning an inbound payload (from any source:
// public capture form, QR/link-in-bio page, embed widget, Make.com scenario,
// per-org webhook, or the global webhook) into a Lead that flows through the
// same normalize → dedup/merge → enrich → enqueue → auto-process pipeline.
//
// Every ingestion route MUST go through ingestLead() so behavior never drifts
// between paths. Route-specific concerns that stay in the route:
//   - Rate limiting  - CORS  - Auth / token lookup  - HTTP response shaping
//
// Callers vary along a few axes, expressed via IngestOptions.

import { prisma } from "@/lib/prisma";
import { LeadSource, type Lead } from "@prisma/client";
import { triggerEnrichment } from "@/lib/make-webhooks";
import { triggerWorkflowsForNewLead } from "@/lib/workflow-engine";
import { scoreLeadRelevance } from "@/lib/ai-relevance";
import { enqueueLead, getAutoProcess, processQueue } from "@/lib/queue-processor";
import { createNotification } from "@/lib/notifications";
import { dispatchWebhookEvent } from "@/lib/outbound-webhooks";
import {
  normalizeLeadData,
  mergeLeadData,
  addSourceToList,
  getSourceLabel,
} from "@/lib/source-normalizer";
import {
  sanitizeEmail,
  sanitizeName,
  sanitizePhone,
  sanitizeTitle,
  sanitizeLocation,
  sanitizeLinkedIn,
  sanitizeUrl,
  sanitizeBio,
  sanitizeNotes,
  sanitizeIndustry,
  sanitizeCompanySize,
  sanitizeInterests,
} from "@/lib/sanitize";

// ─── Source → Prisma enum mapping ───────────────────────────────────────────

const VALID_SOURCES: LeadSource[] = [
  "WEB_FORM", "CAMPAIGN", "LINKEDIN", "REFERRAL", "CONFERENCE",
  "COLD_OUTREACH", "WEBHOOK", "MAKE_COM", "API",
  "FACEBOOK_ADS", "INSTAGRAM_ADS", "GOOGLE_ADS", "LINKEDIN_ADS",
  "CHAT_WIDGET", "EMAIL_INBOUND", "LINKEDIN_ORGANIC", "TWITTER",
  "TWITTER_ORGANIC", "OTHER",
];

export function mapToPrismaSource(sourceId: string): LeadSource {
  return VALID_SOURCES.includes(sourceId as LeadSource)
    ? (sourceId as LeadSource)
    : "WEBHOOK";
}

// ─── Options & result types ─────────────────────────────────────────────────

export interface IngestOptions {
  /**
   * When set, the lead is pinned to this organization and dedup is scoped to
   * it. Used by the public capture endpoint and the per-org webhook where the
   * org is known from the URL/token and must NOT be inferred from the payload.
   *
   * When omitted (the global /api/webhooks/lead), dedup is global-by-email and
   * the org is resolved/created from the payload's company (legacy behavior).
   */
  organizationId?: string;

  /** Default source if the payload doesn't specify one. */
  defaultSource?: string;

  /**
   * If set, the source is forced to one of these (payload source ignored
   * unless it matches). Used by the public capture form which may only ever be
   * WEB_FORM or CHAT_WIDGET, so a caller can't spoof, say, FACEBOOK_ADS.
   */
  allowedSources?: string[];

  /** Require a non-empty name after sanitization (webhooks do; capture uses a fallback). */
  requireName?: boolean;

  /** Fallback name when none supplied and requireName is false (e.g. "Website Visitor"). */
  defaultName?: string;

  /** Validate campaignId against the Campaign table before attaching it. */
  validateCampaign?: boolean;

  /** Notification type for the "new lead" notification (defaults to "new_lead"). */
  newLeadNotificationType?: string;
}

export type IngestResult =
  | { ok: true; status: "created"; leadId: string; source: string }
  | {
      ok: true;
      status: "merged";
      leadId: string;
      source: string;
      allSources: string[];
      updatedFields: string[];
    }
  | { ok: true; status: "duplicate_rejected"; matchedLeadId: string }
  | { ok: false; status: "error"; error: string; httpStatus: number };

// ─── Org resolution + org-scoped dedup (SEC-003) ─────────────────────────────

/**
 * Loose structural view of the Prisma methods resolveOrgAndDedup touches, so the
 * scoping can be unit-tested with an injected fake (Prisma bypasses RLS, so this
 * app-code scoping is the ONLY tenant boundary on the ingest path).
 */
type OrgResolveDb = {
  organization: {
    findFirst: (args: unknown) => Promise<{ id: string } | null>;
    create: (args: unknown) => Promise<{ id: string }>;
  };
  lead: {
    findFirst: (args: unknown) => Promise<Lead | null>;
  };
};

/**
 * Resolve the target organization, then find any existing same-email lead
 * SCOPED TO THAT ORG.
 *
 * SEC-003: the global webhook (POST /api/webhooks/lead) is public and
 * unauthenticated. Dedup used to be global-by-email whenever no org was forced,
 * so a POST carrying a victim's email would merge into / overwrite / disclose
 * that victim's lead in a DIFFERENT tenant. We now resolve the org from the
 * payload FIRST and always scope dedup to it, so an ingest can only ever touch
 * leads in the org its own payload resolves to — never an arbitrary tenant's.
 *
 * When forcedOrgId is set it is used verbatim. As of SEC-A10 EVERY production
 * ingest route pins the org from the URL/token/session (capture form, per-org
 * webhook, and the global /api/webhooks/lead — which now requires a session or
 * webhook secret), so the payload-inference branch below (company-name match →
 * new org → oldest/"Default" org) is legacy and only exercised by unit tests.
 * Do NOT wire a new unauthenticated caller to it: inferring the org from the
 * payload is what allowed cross-tenant injection and unbounded org creation.
 */
export async function resolveOrgAndDedup(
  params: { email: string; company: string | null; forcedOrgId?: string },
  db: OrgResolveDb = prisma as unknown as OrgResolveDb,
): Promise<{ orgId: string; existing: Lead | null }> {
  const { email, company, forcedOrgId } = params;

  let orgId: string | null = forcedOrgId ?? null;

  if (!orgId) {
    if (company) {
      const existingOrg = await db.organization.findFirst({ where: { name: company } });
      if (existingOrg) {
        orgId = existingOrg.id;
      } else {
        const org = await db.organization.create({
          data: { id: `org-${company.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`, name: company },
        });
        orgId = org.id;
      }
    }
    if (!orgId) {
      let defaultOrg = await db.organization.findFirst({ orderBy: { createdAt: "asc" } });
      if (!defaultOrg) {
        defaultOrg = await db.organization.create({ data: { name: "Default" } });
      }
      orgId = defaultOrg.id;
    }
  }

  // Dedup is ALWAYS scoped to the resolved org (SEC-003) — never global-by-email.
  const existing = await db.lead.findFirst({ where: { email, organizationId: orgId } });

  return { orgId, existing };
}

// ─── Main entry point ───────────────────────────────────────────────────────

export async function ingestLead(
  rawBody: Record<string, any>,
  options: IngestOptions = {},
): Promise<IngestResult> {
  const {
    organizationId: forcedOrgId,
    defaultSource = "WEB_FORM",
    allowedSources,
    requireName = false,
    defaultName,
    validateCampaign = false,
    newLeadNotificationType = "new_lead",
  } = options;

  // ── Resolve source ────────────────────────────────────────────────────────
  let sourceId = String(rawBody.source || defaultSource)
    .toUpperCase()
    .replace(/\s+/g, "_");
  if (allowedSources && !allowedSources.includes(sourceId)) {
    sourceId = allowedSources[0];
  }
  const rawPayload = { ...rawBody };

  // ── Normalize source-specific field names → canonical shape ───────────────
  const normalized = normalizeLeadData(rawPayload, sourceId);
  if (normalized._missingEmail) {
    return {
      ok: false,
      status: "error",
      error: "email is required — could not extract from payload",
      httpStatus: 400,
    };
  }

  // ── Sanitize every field (defense in depth, applied to ALL paths) ─────────
  const email = sanitizeEmail(normalized.email || "");
  let name = sanitizeName(normalized.name || "");
  const company = normalized.company ? sanitizeName(normalized.company) : null;
  const phone = normalized.phone ? sanitizePhone(normalized.phone) : null;
  const title = normalized.title ? sanitizeTitle(normalized.title) : null;
  const linkedin = normalized.linkedin ? sanitizeLinkedIn(normalized.linkedin) : null;
  const location = normalized.location ? sanitizeLocation(normalized.location) : null;
  const companyWebsite = normalized.companyWebsite ? sanitizeUrl(normalized.companyWebsite) : null;
  const bio = normalized.bio ? sanitizeBio(normalized.bio) : null;
  const notes = normalized.notes ? sanitizeNotes(normalized.notes) : null;
  const industry = normalized.industry ? sanitizeIndustry(normalized.industry) : null;
  const companySize = normalized.companySize ? sanitizeCompanySize(normalized.companySize) : null;
  const interests = normalized.interests ? sanitizeInterests(normalized.interests) : null;
  const campaignId = normalized.campaignId
    ? String(normalized.campaignId).replace(/[^a-zA-Z0-9-]/g, "")
    : null;

  // ── Validate required fields after sanitization ───────────────────────────
  if (!email) {
    return { ok: false, status: "error", error: "Invalid email address after validation", httpStatus: 400 };
  }
  if (!name) {
    if (requireName) {
      return { ok: false, status: "error", error: "Invalid name after validation", httpStatus: 400 };
    }
    name = defaultName || "Unknown";
  }

  // Rebuild a normalized object with sanitized values for the merge step.
  const cleanNormalized: Record<string, any> = {
    name, email, phone, company, title, linkedin, location,
    companyWebsite, bio, notes, industry, companySize, interests, campaignId,
  };

  // ── Resolve organization + deduplicate (ALWAYS org-scoped) ────────────────
  // SEC-003: resolve the target org from the payload FIRST, then scope dedup to
  // it, so a public, unauthenticated global-webhook POST can never merge into /
  // overwrite / disclose a lead belonging to another tenant by email.
  const { orgId, existing } = await resolveOrgAndDedup({ email, company, forcedOrgId });

  if (existing) {
    const isAdvancedStage =
      existing.pipelineStage === "HIGH_INTENT" ||
      existing.pipelineStage === "READY_FOR_HUMAN";

    if (isAdvancedStage) {
      // Existing lead is already qualified — divert the duplicate.
      await prisma.duplicateLead.create({
        data: {
          name, email, phone, title, company, location, linkedin,
          source: sourceId,
          campaignId,
          rawData: JSON.stringify(rawPayload),
          matchedLeadId: existing.id,
          organizationId: existing.organizationId,
        },
      });

      await createNotification({
        type: "duplicate_rejected",
        title: `Duplicate rejected: ${name}`,
        message: `Lead already in ${existing.pipelineStage.replace("_", " ")} stage. New lead from ${getSourceLabel(sourceId)} was rejected.`,
        leadId: existing.id,
        organizationId: existing.organizationId,
        data: { source: sourceId, email, matchedLeadId: existing.id, reason: "existing_lead_advanced_stage" },
      }).catch(() => {});

      return { ok: true, status: "duplicate_rejected", matchedLeadId: existing.id };
    }

    // Early-stage lead — merge in richer data by source priority.
    const existingData = {
      name: existing.name,
      phone: existing.phone,
      company: existing.company,
      title: existing.title,
      linkedin: existing.linkedin,
      location: existing.location,
      companyWebsite: existing.companyWebsite,
      bio: existing.bio,
      notes: existing.notes,
      industry: existing.industry,
      companySize: existing.companySize,
      interests: existing.interests,
    };

    const merged = mergeLeadData(existingData, cleanNormalized, sourceId, existing.source);
    const allSources = addSourceToList(existing.allSources, sourceId);
    const updatedFields = Object.keys(merged).filter(
      (k) => merged[k as keyof typeof merged] !== existingData[k as keyof typeof existingData],
    );

    await prisma.lead.update({
      where: { id: existing.id },
      data: {
        ...merged,
        allSources,
        lastActive: new Date(),
        ...(campaignId && { campaignId }),
      },
    });

    await createNotification({
      type: "duplicate_merged",
      title: `Lead updated: ${name}`,
      message: `Existing lead enriched with data from ${getSourceLabel(sourceId)}. Updated: ${updatedFields.join(", ") || "none"}.`,
      leadId: existing.id,
      organizationId: existing.organizationId,
      data: { source: sourceId, email, matchedLeadId: existing.id, updatedFields, reason: "merged_richer_data" },
    }).catch(() => {});

    await enqueueLead(existing.id, existing.intentScore >= 80 ? 10 : 5);
    triggerAutoProcess();

    return {
      ok: true,
      status: "merged",
      leadId: existing.id,
      source: sourceId,
      allSources: JSON.parse(allSources),
      updatedFields,
    };
  }

  // ── New lead ──────────────────────────────────────────────────────────────
  // Organization already resolved above (org-scoped dedup found no match).

  // ── Validate campaignId (only when requested) ─────────────────────────────
  let validCampaignId: string | null = campaignId;
  if (campaignId && validateCampaign) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    validCampaignId = campaign ? campaignId : null;
  }

  const prismaSource = mapToPrismaSource(sourceId);

  // ── Enforce plan lead limit ──────────────────────────────────────────────
  const org = await prisma.organization.findUnique({
    where: { id: orgId! },
    select: { maxLeads: true },
  });
  if (org) {
    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);
    const leadCount = await prisma.lead.count({
      where: {
        organizationId: orgId!,
        createdAt: { gte: currentMonth },
      },
    });
    if (leadCount >= org.maxLeads) {
      return {
        ok: false,
        status: "error",
        error: `Monthly lead limit reached (${org.maxLeads}). Upgrade your plan for more.`,
        httpStatus: 403,
      };
    }
  }

  const lead = await prisma.lead.create({
    data: {
      name, email, phone, title, company, location, linkedin,
      companyWebsite, bio, notes, industry, companySize, interests,
      source: prismaSource,
      pipelineStage: "INBOUND",
      aiProcessing: true,
      organizationId: orgId!,
      campaignId: validCampaignId,
      allSources: JSON.stringify([sourceId]),
    },
  });

  // Enrichment agent bookkeeping — kicks off the AI pipeline.
  await prisma.agentAction.create({
    data: { agentType: "WEB_SCRAPER", action: "ENRICHMENT_TRIGGERED", status: "PENDING", leadId: lead.id },
  });

  await prisma.event.create({
    data: {
      type: "WEBHOOK_RECEIVED",
      title: `New lead via ${getSourceLabel(sourceId)}: ${name}`,
      data: JSON.stringify({ source: sourceId, rawPayload }),
      leadId: lead.id,
    },
  });

  await createNotification({
    type: newLeadNotificationType,
    title: `New Lead: ${name}`,
    message: `${name} from ${company || "Unknown Company"} was added via ${getSourceLabel(sourceId)}. AI enrichment started.`,
    leadId: lead.id,
    organizationId: lead.organizationId,
    data: { source: sourceId, email, company },
  }).catch(() => {});

  // ── Kick off processing pipeline ──────────────────────────────────────────
  await enqueueLead(lead.id, lead.intentScore >= 80 ? 10 : 5);
  triggerAutoProcess();
  triggerWorkflowsForNewLead(lead.id, orgId!).catch((err) =>
    console.error("[lead-ingest] workflow trigger failed:", err)
  );
  scoreLeadRelevance(lead.id, orgId!).catch((err) =>
    console.error("[lead-ingest] relevance scoring failed:", err)
  );

  // Make.com enrichment — external fallback (only fires if configured).
  triggerEnrichment({
    leadId: lead.id,
    name: lead.name,
    company: lead.company || undefined,
    email: lead.email,
    title: lead.title || undefined,
    linkedin: lead.linkedin || undefined,
  }).catch((err) => console.error("[lead-ingest] Make.com enrichment trigger failed:", err));

  // Notify subscribed outbound webhooks (Zapier/Make/custom). Created path only —
  // merges/duplicates don't emit lead.created. Fire-and-forget.
  void dispatchWebhookEvent(lead.organizationId, "lead.created", {
    leadId: lead.id,
    name: lead.name,
    email: lead.email,
    company: lead.company,
    title: lead.title,
    source: sourceId,
    intentScore: lead.intentScore,
  });

  return { ok: true, status: "created", leadId: lead.id, source: sourceId };
}

// ─── Fire-and-forget auto-processing ────────────────────────────────────────

function triggerAutoProcess() {
  getAutoProcess()
    .then((autoOn) => {
      if (autoOn) {
        processQueue().catch((err) =>
          console.error("[lead-ingest] Auto-process failed:", err.message),
        );
      }
    })
    .catch(() => {});
}
