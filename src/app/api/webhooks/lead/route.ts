import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { LeadSource } from "@prisma/client";
import { triggerEnrichment } from "@/lib/make-webhooks";
import { enqueueLead, getAutoProcess, processQueue } from "@/lib/queue-processor";
import { createNotification } from "@/lib/notifications";
import {
  normalizeLeadData,
  mergeLeadData,
  addSourceToList,
  getSourceLabel,
  type LeadSourceId,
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
  sanitizeSource,
  checkRateLimit,
} from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  const rawBody = await request.json();

  // ── Identify source ──────────────────────────────────────────────────────
  // Accepts source from body or defaults to WEB_FORM.
  // Make.com scenarios pass source explicitly per scenario type.
  const sourceId = (rawBody.source || "WEB_FORM").toUpperCase().replace(/\s+/g, "_");
  const rawPayload = { ...rawBody };

  // ── Rate limiting by source ──────────────────────────────────────────────
  const rateLimitKey = `webhook_${sourceId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 100, 60000); // 100 requests per minute per source
  if (!rateLimit.allowed) {
    return NextResponse.json({
      error: "Rate limit exceeded. Please try again later.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
    }, { status: 429 });
  }

  // ── Normalize: map source-specific fields → canonical LeadFlowX format ───
  const normalized = normalizeLeadData(rawPayload, sourceId);

  if (normalized._missingEmail) {
    return NextResponse.json(
      { error: "email is required — could not extract from payload", source: sourceId },
      { status: 400 },
    );
  }

  // ── Sanitize all input fields to prevent injection attacks ───────────────
  const name = sanitizeName(normalized.name || '');
  const email = sanitizeEmail(normalized.email || '');
  const company = sanitizeName(normalized.company || '');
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
  const campaignId = normalized.campaignId ? String(normalized.campaignId).replace(/[^a-zA-Z0-9-]/g, '') : null;

  // ── Validate required fields after sanitization ───────────────────────────
  if (!email) {
    return NextResponse.json(
      { error: "Invalid email address after validation", source: sourceId },
      { status: 400 },
    );
  }
  if (!name) {
    return NextResponse.json(
      { error: "Invalid name after validation", source: sourceId },
      { status: 400 },
    );
  }

  // ── Check for existing lead by email (strict dedup) ──────────────────────
  const existing = await prisma.lead.findFirst({ where: { email } });

  if (existing) {
    // ── Check if existing lead is in advanced stage ──────────────────────
    const isAdvancedStage =
      existing.pipelineStage === "HIGH_INTENT" ||
      existing.pipelineStage === "READY_FOR_HUMAN";

    if (isAdvancedStage) {
      // Reject duplicate - existing lead is already qualified
      await prisma.duplicateLead.create({
        data: {
          name, email, phone, title, company, location, linkedin,
          source: sourceId,
          campaignId,
          rawData: JSON.stringify(rawPayload),
          matchedLeadId: existing.id,
        },
      });

      await createNotification({
        type: "duplicate_rejected",
        title: `Duplicate rejected: ${name}`,
        message: `Lead already in ${existing.pipelineStage.replace("_", " ")} stage. New lead from ${getSourceLabel(sourceId)} was rejected.`,
        leadId: existing.id,
        organizationId: existing.organizationId,
        data: {
          source: sourceId,
          email,
          matchedLeadId: existing.id,
          reason: "existing_lead_advanced_stage",
        },
      });

      return NextResponse.json({
        status: "duplicate_rejected",
        message: "Lead already exists in advanced stage — sent to duplicates",
        matchedLeadId: existing.id,
      });
    }

    // ── Merge: existing lead is in early stage, update with richer data ──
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

    const merged = mergeLeadData(existingData, normalized, sourceId, existing.source);

    // Track all sources this lead came from
    const allSources = addSourceToList(existing.allSources, sourceId);

    // Check if we actually updated any fields
    const updatedFields = Object.keys(merged).filter(
      (k) => merged[k as keyof typeof merged] !== existingData[k as keyof typeof existingData]
    );

    await prisma.lead.update({
      where: { id: existing.id },
      data: {
        ...merged,
        allSources,
        ...(campaignId && { campaignId }),
      },
    });

    await createNotification({
      type: "duplicate_merged",
      title: `Lead updated: ${name}`,
      message: `Existing lead enriched with data from ${getSourceLabel(sourceId)}. Updated: ${updatedFields.join(", ") || "none"}.`,
      leadId: existing.id,
      organizationId: existing.organizationId,
      data: {
        source: sourceId,
        email,
        matchedLeadId: existing.id,
        updatedFields,
        reason: "merged_richer_data",
      },
    });

    // Re-enqueue in case new source data triggers re-processing
    await enqueueLead(existing.id, existing.intentScore >= 80 ? 10 : 5);

    getAutoProcess().then((autoOn) => {
      if (autoOn) {
        processQueue().catch((err) =>
          console.error(`[Queue] Auto-process failed on merge:`, err.message),
        );
      }
    }).catch(() => {});

    return NextResponse.json({
      status: "merged",
      leadId: existing.id,
      source: sourceId,
      allSources: JSON.parse(allSources),
      updatedFields,
    });
  }

  // ── New lead ────────────────────────────────────────────────────────────
  let orgId: string | null = null;
  if (company) {
    const existingOrg = await prisma.organization.findFirst({ where: { name: company } });
    if (existingOrg) {
      orgId = existingOrg.id;
    } else {
      const org = await prisma.organization.create({
        data: { id: `org-${company.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`, name: company },
      });
      orgId = org.id;
    }
  }
  // Fallback: ensure orgId is set (Lead requires it)
  if (!orgId) {
    let defaultOrg = await prisma.organization.findFirst({ orderBy: { createdAt: "asc" } });
    if (!defaultOrg) {
      defaultOrg = await prisma.organization.create({ data: { name: "Default" } });
    }
    orgId = defaultOrg.id;
  }

  // Validate campaignId — only set if the campaign exists in DB
  let validCampaignId: string | null = null;
  if (campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (campaign) {
      validCampaignId = campaignId;
    } else {
    }
  }

  // Map source ID to Prisma enum
  const prismaSource = mapToPrismaSource(sourceId);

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

  // Create notification for new lead
  await createNotification({
    type: "new_lead",
    title: `New Lead: ${name}`,
    message: `${name} from ${company || "Unknown Company"} was added via ${getSourceLabel(sourceId)}. AI enrichment started.`,
    leadId: lead.id,
    organizationId: lead.organizationId,
    data: {
      source: sourceId,
      email,
      company,
    },
  });

  // ── Processing pipeline ────────────────────────────────────────────────
  // Retry chain for Modal crawl failures:
  //   1. Queue processor (primary, 2 attempts with priority ordering)
  //   2. Modal crawler (3 retries with exponential backoff)
  //   3. Direct fetch fallback (if Modal is down)
  //   4. Make.com enrichment (external fallback, if configured)
  //
  // Agent auto-run is NOT triggered here — it's available as a manual
  // retry from the /agents page if the queue fails.

  await enqueueLead(lead.id, lead.intentScore >= 80 ? 10 : 5);

  getAutoProcess().then((autoOn) => {
    if (autoOn) {
      processQueue().catch((err) =>
        console.error(`[Queue] Auto-process failed:`, err.message),
      );
    }
  }).catch(() => {});

  // Make.com enrichment — external fallback (only if webhook URLs are configured)
  triggerEnrichment({
    leadId: lead.id,
    name: lead.name,
    company: lead.company || undefined,
    email: lead.email,
    title: lead.title || undefined,
    linkedin: lead.linkedin || undefined,
  }).catch((err) =>
    console.error(`[Webhook] Make.com enrichment trigger failed:`, err),
  );

  return NextResponse.json({
    status: "created",
    leadId: lead.id,
    source: sourceId,
  }, { status: 201 });
}

// ─── Map source ID to Prisma LeadSource enum ────────────────────────────────

const VALID_SOURCES: LeadSource[] = [
  "WEB_FORM", "CAMPAIGN", "LINKEDIN", "REFERRAL", "CONFERENCE",
  "COLD_OUTREACH", "WEBHOOK", "MAKE_COM", "API",
  "FACEBOOK_ADS", "INSTAGRAM_ADS", "GOOGLE_ADS", "LINKEDIN_ADS",
  "CHAT_WIDGET", "EMAIL_INBOUND", "LINKEDIN_ORGANIC", "OTHER",
];

function mapToPrismaSource(sourceId: string): LeadSource {
  return VALID_SOURCES.includes(sourceId as LeadSource) ? (sourceId as LeadSource) : "WEBHOOK";
}
