import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import {
  sanitizeEmail,
  sanitizeName,
  sanitizePhone,
  sanitizeTitle,
  sanitizeLocation,
  sanitizeLinkedIn,
  sanitizeSource,
  sanitizeString,
  checkRateLimit,
} from "@/lib/sanitize";
import { createNotification } from "@/lib/notifications";
import { triggerWorkflowsForNewLead } from "@/lib/workflow-engine";
import { subscriptionEnded as subscriptionHasEnded } from "@/lib/subscription-status";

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

  // Delegate the lapsed-decision to the single source of truth (SEC-006).
  return subscriptionHasEnded(organization);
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

  // Atomic decrement guarded on balance (SEC-A14) — prevents the check-then-decrement
  // race from driving credits negative under concurrent lead creation.
  const applied = await prisma.credit.updateMany({
    where: { id: credit.id, credits: { gte: creditsToConsume } },
    data: { credits: { decrement: creditsToConsume } },
  });
  if (applied.count === 0) {
    return { success: false, creditsConsumed: 0, message: "Insufficient credits" };
  }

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

  // Rate limiting
  const rateLimitKey = `leads_get_${auth.organizationId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 100, 60000); // 100 requests per minute
  if (!rateLimit.allowed) {
    return NextResponse.json({
      error: "Rate limit exceeded. Please try again later.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
    }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage") ? sanitizeString(searchParams.get("stage")!) : null;
  const search = searchParams.get("search") ? sanitizeString(searchParams.get("search")!) : null;
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100); // Cap at 100

  const where: any = { organizationId: auth.organizationId };

  if (stage) where.pipelineStage = stage.toUpperCase().replace(/[^A-Z_]/g, '');
  if (search) {
    // Sanitize search input to prevent injection
    const sanitizedSearch = search.replace(/[^\w\s@.-]/g, '');
    where.OR = [
      { name: { contains: sanitizedSearch, mode: "insensitive" } },
      { email: { contains: sanitizedSearch, mode: "insensitive" } },
      { company: { contains: sanitizedSearch, mode: "insensitive" } },
    ];
  }

  // Viewing leads is a READ — never consume credits or block it. When a trial
  // lapses we restrict writes (create/import/send), not the ability to see data
  // the user already owns.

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

  // Rate limiting
  const rateLimitKey = `leads_post_${auth.organizationId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 50, 60000); // 50 creates per minute
  if (!rateLimit.allowed) {
    return NextResponse.json({
      error: "Rate limit exceeded. Please try again later.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
    }, { status: 429 });
  }

  const body = await request.json();

  // ── Sanitize all input fields ─────────────────────────────────────────────
  const name = sanitizeName(body.name || '');
  const email = sanitizeEmail(body.email || '');
  const phone = body.phone ? sanitizePhone(body.phone) : null;
  const title = body.title ? sanitizeTitle(body.title) : null;
  const company = body.company ? sanitizeName(body.company) : null;
  const location = body.location ? sanitizeLocation(body.location) : null;
  const linkedin = body.linkedin ? sanitizeLinkedIn(body.linkedin) : null;
  const source = sanitizeSource(body.source || 'WEB_FORM');
  const pipelineStage = sanitizeString(body.pipelineStage || 'INBOUND').toUpperCase().replace(/[^A-Z_]/g, '') || 'INBOUND';

  // ── Validate required fields ───────────────────────────────────────────────
  if (!email) {
    return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "Valid name is required" }, { status: 400 });
  }

  // Creating a lead is a WRITE. Once the trial/subscription has lapsed and the
  // org is out of credits, block it with 402 instead of silently continuing.
  // Admins have unlimited access and skip the charge entirely.
  if (!auth.isPlatformAdmin) {
    try {
      const result = await consumeCredits(auth.organizationId, 'CREATE_LEAD', `Created lead: ${name || email}`);
      if (!result.success) {
        return NextResponse.json(
          {
            error: "Your free trial has ended. Watch an ad to earn credits or upgrade to keep adding leads.",
            reason: "insufficient_credits",
          },
          { status: 402 },
        );
      }
    } catch (creditError) {
      console.warn('Credit consumption error, allowing lead creation:', creditError);
    }
  }

  // ── Enforce plan lead limit ───────────────────────────────────────────────
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { maxLeads: true },
  });
  if (org) {
    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);
    const leadCount = await prisma.lead.count({
      where: {
        organizationId: auth.organizationId,
        createdAt: { gte: currentMonth },
      },
    });
    if (leadCount >= org.maxLeads) {
      return NextResponse.json(
        { error: `Monthly lead limit reached (${org.maxLeads}). Upgrade your plan for more.` },
        { status: 403 },
      );
    }
  }

  const lead = await prisma.lead.create({
    data: {
      name,
      email,
      phone,
      title,
      company,
      location,
      linkedin,
      source: source as any,
      pipelineStage: pipelineStage as any,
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

  // Notify on manual lead creation (import/webhook/capture already notify via
  // ingestLead). No throttle — new_lead is significant every time.
  await createNotification({
    type: "new_lead",
    title: `New lead: ${lead.name}`,
    message: lead.company
      ? `${lead.name} from ${lead.company} was added.`
      : `${lead.name} was added.`,
    leadId: lead.id,
    organizationId: auth.organizationId,
  }).catch((err) => console.error("[Leads] new_lead notification failed:", err));

  triggerWorkflowsForNewLead(lead.id, auth.organizationId).catch((err) =>
    console.error("[Leads] workflow trigger failed:", err)
  );

  return NextResponse.json(serializeLead(lead), { status: 201 });
}