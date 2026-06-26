import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerAgentsForLead } from "@/app/api/agents/run/route";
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
    // ── Merge: combine data from multiple sources intelligently ────────────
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

  // ── New lead ─────────────────────────────────────────────────────────────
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
      campaignId,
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

  // ── Processing pipeline (Modal crawl retry + fallback chain) ─────────────
  // 1. Queue processor — primary path (immediate if auto_process is on)
  await enqueueLead(lead.id, lead.intentScore >= 80 ? 10 : 5);

  getAutoProcess().then((autoOn) => {
    if (autoOn) {
      processQueue().catch((err) =>
        console.error(`[Queue] Auto-process failed:`, err.message),
      );
    }
  }).catch(() => {});

  // 2. Agent auto-run — retry path (runs enabled autoRun agents)
  triggerAgentsForLead(lead.id).catch((err) =>
    console.error(`[Webhook] Auto-run trigger failed:`, err.message),
  );

  // 3. Make.com enrichment — external fallback (Modal crawl via Make.com if direct fails)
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
