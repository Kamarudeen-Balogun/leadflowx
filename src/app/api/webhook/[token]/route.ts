import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { LeadSource } from '@prisma/client';
import {
  normalizeLeadData,
  mergeLeadData,
  addSourceToList,
  getSourceLabel,
} from '@/lib/source-normalizer';
import { enqueueLead, getAutoProcess, processQueue } from '@/lib/queue-processor';
import { createNotification } from '@/lib/notifications';

// POST /api/webhook/[token]
// Per-user webhook URL for lead ingestion
// Users share their unique URL: https://app.com/api/webhook/abc123def456
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  // Look up organization by webhook secret
  const setting = await prisma.appSettings.findFirst({
    where: { key: 'webhookSecret', value: token },
  });

  if (!setting) {
    return NextResponse.json({ error: 'Invalid webhook URL' }, { status: 404 });
  }

  const organizationId = setting.organizationId;
  if (!organizationId) {
    return NextResponse.json({ error: 'Invalid webhook configuration' }, { status: 500 });
  }

  const rawBody = await request.json();
  const sourceId = (rawBody.source || 'WEBHOOK').toUpperCase().replace(/\s+/g, '_');
  const rawPayload = { ...rawBody };

  const normalized = normalizeLeadData(rawPayload, sourceId);

  if (normalized._missingEmail) {
    return NextResponse.json(
      { error: 'email is required' },
      { status: 400 }
    );
  }

  const {
    name, email, company, phone, title, linkedin, location,
    companyWebsite, bio, notes, industry, companySize, interests, campaignId,
  } = normalized;

  // Check for existing lead within this organization
  const existing = await prisma.lead.findFirst({
    where: { email, organizationId },
  });

  if (existing) {
    const isAdvancedStage =
      existing.pipelineStage === 'HIGH_INTENT' ||
      existing.pipelineStage === 'READY_FOR_HUMAN';

    if (isAdvancedStage) {
      await prisma.duplicateLead.create({
        data: {
          name, email, phone, title, company, location, linkedin,
          source: sourceId,
          campaignId,
          rawData: JSON.stringify(rawPayload),
          matchedLeadId: existing.id,
          organizationId,
        },
      });

      await createNotification({
        type: 'duplicate_rejected',
        title: `Duplicate rejected: ${name}`,
        message: `Lead already in ${existing.pipelineStage.replace('_', ' ')} stage.`,
        leadId: existing.id,
        organizationId,
      });

      return NextResponse.json({
        status: 'duplicate_rejected',
        matchedLeadId: existing.id,
      });
    }

    // Merge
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
    const allSources = addSourceToList(existing.allSources, sourceId);
    const updatedFields = Object.keys(merged).filter(
      (k) => merged[k as keyof typeof merged] !== existingData[k as keyof typeof existingData]
    );

    await prisma.lead.update({
      where: { id: existing.id },
      data: { ...merged, allSources, ...(campaignId && { campaignId }) },
    });

    await createNotification({
      type: 'duplicate_merged',
      title: `Lead updated: ${name}`,
      message: `Enriched with data from ${getSourceLabel(sourceId)}.`,
      leadId: existing.id,
      organizationId,
    });

    await enqueueLead(existing.id, existing.intentScore >= 80 ? 10 : 5);

    return NextResponse.json({
      status: 'merged',
      leadId: existing.id,
      updatedFields,
    });
  }

  // New lead
  let orgId: string | null = null;
  if (company) {
    const existingOrg = await prisma.organization.findFirst({ where: { name: company } });
    if (existingOrg) {
      orgId = existingOrg.id;
    } else {
      const org = await prisma.organization.create({
        data: { id: `org-${company.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`, name: company },
      });
      orgId = org.id;
    }
  }

  const prismaSource = mapToPrismaSource(sourceId);

  const lead = await prisma.lead.create({
    data: {
      name, email, phone, title, company, location, linkedin,
      companyWebsite, bio, notes, industry, companySize, interests,
      source: prismaSource,
      pipelineStage: 'INBOUND',
      aiProcessing: true,
      organizationId,
      campaignId: campaignId || null,
      allSources: JSON.stringify([sourceId]),
    },
  });

  await prisma.agentAction.create({
    data: { agentType: 'WEB_SCRAPER', action: 'ENRICHMENT_TRIGGERED', status: 'PENDING', leadId: lead.id },
  });

  await prisma.event.create({
    data: {
      type: 'WEBHOOK_RECEIVED',
      title: `New lead via ${getSourceLabel(sourceId)}: ${name}`,
      data: JSON.stringify({ source: sourceId, rawPayload }),
      leadId: lead.id,
    },
  });

  await enqueueLead(lead.id, lead.intentScore >= 80 ? 10 : 5);

  getAutoProcess().then((autoOn) => {
    if (autoOn) {
      processQueue().catch((err) =>
        console.error(`[Webhook] Auto-process failed:`, err.message),
      );
    }
  }).catch(() => {});

  return NextResponse.json({
    status: 'created',
    leadId: lead.id,
    source: sourceId,
  }, { status: 201 });
}

const VALID_SOURCES: LeadSource[] = [
  'WEB_FORM', 'CAMPAIGN', 'LINKEDIN', 'REFERRAL', 'CONFERENCE',
  'COLD_OUTREACH', 'WEBHOOK', 'MAKE_COM', 'API',
  'FACEBOOK_ADS', 'INSTAGRAM_ADS', 'GOOGLE_ADS', 'LINKEDIN_ADS',
  'CHAT_WIDGET', 'EMAIL_INBOUND', 'LINKEDIN_ORGANIC', 'OTHER',
];

function mapToPrismaSource(sourceId: string): LeadSource {
  return VALID_SOURCES.includes(sourceId as LeadSource) ? (sourceId as LeadSource) : 'WEBHOOK';
}
