import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// Credit costs for different actions
const CREDIT_COSTS = {
  GET_LEADS: 1,
  ENRICH_LEAD: 5,
  SEND_EMAIL: 2,
  SEND_SEQUENCE: 3,
  CREATE_LEAD: 1,
  WEB_CRAWL: 10,
  AI_SCORING: 3,
  EMAIL_ANALYSIS: 2,
  WORKFLOW_RUN: 5,
  API_CALL: 1,
  BULK_ENRICH: 50,
  SEND_EMAIL_VIA_WORKFLOW: 2,
  ENRICH_LEAD_VIA_API: 5,
  BULK_SEND_EMAIL: 10,
  AI_RESEARCH: 15,
  EXPORT_LEADS: 3,
  DUPLICATE_CHECK: 1,
  LEAD_SCORING: 2,
  TAG_LEAD: 1,
  UPDATE_LEAD_STATUS: 1,
  CREATE_CAMPAIGN: 10,
  SEND_INVITE: 2,
  MANAGE_TEAM: 5,
  VIEW_ANALYTICS: 1,
  GENERATE_REPORT: 5,
  SCHEDULE_EMAIL: 1,
  CREATE_TEMPLATE: 2,
  USE_AI_DRAFT: 3,
  ANALYZE_SENTIMENT: 2,
  TRACK_ENGAGEMENT: 1,
  MANAGE_PIPELINE: 5,
  IMPORT_LEADS: 10,
  EXPORT_PIPELINE: 5,
  BULK_UPDATE_LEADS: 20,
  CREATE_SEQUENCE: 5,
  RUN_AUTOMATION: 3,
  INTEGRATION_WEBHOOK: 2,
  API_RATE_LIMIT_EXCEEDED: 100,
};

function serializeLead(lead: any) {
  return {
    ...lead,
    aiSignals: typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : lead.aiSignals,
    allSources: typeof lead.allSources === "string" ? JSON.parse(lead.allSources) : lead.allSources,
  };
}

async function checkSubscriptionEnded(organizationId: string): Promise<boolean> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      plan: true,
      trialEndsAt: true,
      subscriptionEndsAt: true,
    },
  });

  if (!organization) return false;
  
  // If on free plan, credits are always available (no subscription)
  if (organization.plan === 'free') {
    // Check if trial has ended
    if (organization.trialEndsAt) {
      return new Date() > new Date(organization.trialEndsAt);
    }
    return false;
  }
  
  // For paid plans, check subscription end date
  if (organization.subscriptionEndsAt) {
    return new Date() > new Date(organization.subscriptionEndsAt);
  }
  
  return false;
}

async function consumeCredits(organizationId: string, actionType: string, details?: string): Promise<{ success: boolean; creditsConsumed: number; message?: string }> {
  const subscriptionEnded = await checkSubscriptionEnded(organizationId);
  
  // Only consume credits if subscription has ended
  if (!subscriptionEnded) {
    return { success: true, creditsConsumed: 0, message: "Subscription is active - no credits required" };
  }

  const credit = await prisma.credit.findFirst({
    where: { organizationId },
  });

  if (!credit) {
    return { success: false, creditsConsumed: 0, message: "No credits available" };
  }

  const creditsToConsume = CREDIT_COSTS[actionType as keyof typeof CREDIT_COSTS] || 0;

  if (credit.credits < creditsToConsume) {
    return { success: false, creditsConsumed: 0, message: "Insufficient credits" };
  }

  await prisma.credit.update({
    where: { id: credit.id },
    data: {
      credits: { decrement: creditsToConsume },
    },
  });

  await prisma.creditConsumption.create({
    data: {
      organizationId,
      creditId: credit.id,
      actionType,
      creditsConsumed: creditsToConsume,
      details: details || null,
    },
  });

  return { success: true, creditsConsumed: creditsToConsume };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage");
  const search = searchParams.get("search");
  const limit = parseInt(searchParams.get("limit") || "50");

  const where: any = { organizationId: auth.organizationId };

  if (stage) where.pipelineStage = stage.toUpperCase();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
    ];
  }

  // Consume credits for viewing leads
  try {
    const result = await consumeCredits(auth.organizationId, 'GET_LEADS', 'Viewed leads list');
    if (!result.success) {
      console.warn('Credit consumption failed:', result.message);
    }
  } catch (creditError) {
    console.warn('Credit consumption failed, continuing with lead fetch:', creditError);
  }

  const leads = await prisma.lead.findMany({
    where,
    take: limit,
    orderBy: { createdAt: "desc" },
  });

  // No caching - leads need to be real-time
  return NextResponse.json(leads.map(serializeLead));
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();

  // Consume credits for creating a lead
  try {
    const result = await consumeCredits(auth.organizationId, 'CREATE_LEAD', `Created lead: ${body.name || body.email}`);
    if (!result.success) {
      console.warn('Credit consumption failed:', result.message);
    }
  } catch (creditError) {
    console.warn('Credit consumption failed, continuing with lead creation:', creditError);
  }

  const lead = await prisma.lead.create({
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      title: body.title,
      company: body.company,
      location: body.location,
      linkedin: body.linkedin,
      source: body.source || "WEB_FORM",
      pipelineStage: body.pipelineStage || "INBOUND",
      organizationId: auth.organizationId,
    },
  });

  await prisma.event.create({
    data: {
      type: "LEAD_CREATED",
      title: `New lead created: ${lead.name}`,
      leadId: lead.id,
    },
  });

  return NextResponse.json(serializeLead(lead), { status: 201 });
}