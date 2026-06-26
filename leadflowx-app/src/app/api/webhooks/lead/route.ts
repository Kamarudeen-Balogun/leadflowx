import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerEnrichment } from "@/lib/make-webhooks";
import { enqueueLead, getAutoProcess, processQueue } from "@/lib/queue-processor";
import {
  normalizeLeadData,
  mergeLeadData,
  addSourceToList,
  getSourceLabel,
  type LeadSourceId,
} from "@/lib/source-normalizer";

export async function POST(request: NextRequest) {
  const rawBody = await request.json();

  // ── Identify source ──────────────────────────────────────────────────────
  // Accepts source from body or defaults to WEB_FORM.
  // Make.com scenarios pass source explicitly per scenario type.
  const sourceId = (rawBody.source || "WEB_FORM").toUpperCase().replace(/\s+/g, "_");
  const rawPayload = { ...rawBody };

  // ── Normalize: map source-specific fields → canonical LeadFlowX format ───
  const normalized = normalizeLeadData(rawPayload, sourceId);

  if (normalized._missingEmail) {
    return NextResponse.json(
      { error: "email is required — could not extract from payload", source: sourceId },
      { status: 400 },
    );
  }

  const {
    name, email, company, phone, title, linkedin, location,
    companyWebsite, bio, notes, industry, companySize, interests, campaignId,
  } = normalized;

  // ── Check for existing lead by email (cross-source dedup) ────────────────
  const existing = await prisma.lead.findUnique({ where: { email } });

  if (existing) {
    // ── Full duplicate check: same name + company + phone → reject ──────
    const isFullDuplicate =
      existing.name === name &&
      existing.company === (company || null) &&
      (existing.phone || null) === (phone || null);

    if (isFullDuplicate) {
      await prisma.duplicateLead.create({
        data: {
          name, email, phone, title, company, location, linkedin,
          source: sourceId,
          campaignId,
          rawData: JSON.stringify(rawPayload),
          matchedLeadId: existing.id,
        },
      });

      await prisma.event.create({
        data: {
          type: "DUPLICATE_REJECTED",
          title: `Duplicate lead rejected: ${name}`,
          data: JSON.stringify({ source: sourceId, email, matchedLeadId: existing.id }),
          leadId: existing.id,
        },
      });

      return NextResponse.json({
        status: "duplicate",
        message: "Lead already exists with matching details — sent to duplicates",
        matchedLeadId: existing.id,
      });
    }

    // ── Partial match: merge data from multiple sources ──────────────────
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

    await prisma.lead.update({
      where: { id: existing.id },
      data: {
        ...merged,
        allSources,
        ...(campaignId && { campaignId }),
      },
    });

    // Log the multi-source merge event
    await prisma.event.create({
      data: {
        type: "LEAD_MERGED",
        title: `Lead merged from ${getSourceLabel(sourceId)}`,
        data: JSON.stringify({ source: sourceId, email, mergedFields: Object.keys(merged).filter(k => merged[k] !== existingData[k as keyof typeof existingData]) }),
        leadId: existing.id,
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

  // Validate campaignId — only set if the campaign exists in DB
  let validCampaignId: string | null = null;
  if (campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (campaign) {
      validCampaignId = campaignId;
    } else {
      console.log(`[Webhook] campaignId "${campaignId}" not found in DB, skipping`);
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
      organizationId: orgId,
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

function mapToPrismaSource(sourceId: string): any {
  const valid = [
    "WEB_FORM", "CAMPAIGN", "LINKEDIN", "REFERRAL", "CONFERENCE",
    "COLD_OUTREACH", "WEBHOOK", "MAKE_COM", "API",
    "FACEBOOK_ADS", "INSTAGRAM_ADS", "GOOGLE_ADS", "LINKEDIN_ADS",
    "CHAT_WIDGET", "EMAIL_INBOUND", "LINKEDIN_ORGANIC", "OTHER",
  ];
  return valid.includes(sourceId) ? sourceId : "WEBHOOK";
}
