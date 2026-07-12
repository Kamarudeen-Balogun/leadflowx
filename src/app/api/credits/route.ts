import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// Note: Edge runtime disabled for Prisma compatibility
// export const runtime = 'edge';

// Credit costs for different actions
const CREDIT_COSTS = {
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
  API_RATE_LIMIT_EXCEEDED: 100, // Rate limit exceeded
};

// Get current credit balance
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Check if user is admin - admins have unlimited access
    const isAdmin = auth.userRole === 'admin';

    // Get organization with subscription info
    const organization = await prisma.organization.findUnique({
      where: { id: auth.organizationId },
      select: {
        plan: true,
        trialEndsAt: true,
        subscriptionEndsAt: true,
      },
    });

    let credit = await prisma.credit.findFirst({
      where: { organizationId: auth.organizationId },
    });

    if (!credit) {
      // Create default credit entry for organization
      credit = await prisma.credit.create({
        data: {
          organizationId: auth.organizationId,
          credits: 0,
        },
      });
    }

    // Check if subscription has ended (credits should only be consumed after)
    const subscriptionEnded = isSubscriptionEnded(organization);

    return NextResponse.json({
      credits: credit.credits,
      costs: CREDIT_COSTS,
      subscription: {
        plan: organization?.plan || 'free',
        trialEndsAt: organization?.trialEndsAt,
        subscriptionEndsAt: organization?.subscriptionEndsAt,
        subscriptionEnded,
      },
      isAdmin, // Include admin status
    });
  } catch (error) {
    console.error("[Credits GET]", error);
    return NextResponse.json({ error: "Failed to fetch credits" }, { status: 500 });
  }
}

// Helper function to check if subscription has ended
function isSubscriptionEnded(organization: any): boolean {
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

// Add credits (via ad views)
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { credits, adPlatform = "unknown" } = body;

    if (typeof credits !== "number" || credits <= 0) {
      return NextResponse.json({ error: "Invalid credits amount" }, { status: 400 });
    }

    // Update or create credit entry
    let credit = await prisma.credit.findFirst({
      where: { organizationId: auth.organizationId },
    });

    if (!credit) {
      credit = await prisma.credit.create({
        data: {
          organizationId: auth.organizationId,
          credits: credits,
        },
      });
    } else {
      credit = await prisma.credit.update({
        where: { id: credit.id },
        data: {
          credits: { increment: credits },
        },
      });
    }

    // Record ad credit
    await prisma.adCredit.create({
      data: {
        organizationId: auth.organizationId,
        creditId: credit.id,
        adViews: 1, // Each credit addition represents one ad view
        creditsEarned: credits,
        adPlatform,
      },
    });

    return NextResponse.json({
      success: true,
      credits: credit.credits,
      creditsAdded: credits,
    });
  } catch (error) {
    console.error("[Credits POST]", error);
    return NextResponse.json({ error: "Failed to add credits" }, { status: 500 });
  }
}

// Consume credits for an action
export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Admin users have unlimited access - no credits consumed
    if (auth.userRole === 'admin') {
      return NextResponse.json({
        success: true,
        message: "Admin user - unlimited access",
        credits: 0,
        creditsConsumed: 0,
        isAdmin: true,
      });
    }

    const body = await request.json();
    const { actionType, credits, details } = body;

    if (!actionType) {
      return NextResponse.json({ error: "Action type is required" }, { status: 400 });
    }

    // Validate action type
    const validActions = Object.keys(CREDIT_COSTS);
    if (!validActions.includes(actionType) && typeof credits !== "number") {
      return NextResponse.json({ error: "Invalid action type" }, { status: 400 });
    }

    // Get organization with subscription info
    const organization = await prisma.organization.findUnique({
      where: { id: auth.organizationId },
      select: {
        plan: true,
        trialEndsAt: true,
        subscriptionEndsAt: true,
      },
    });

    // Check if subscription has ended
    const subscriptionEnded = isSubscriptionEnded(organization);

    // Only consume credits if subscription has ended
    if (!subscriptionEnded) {
      return NextResponse.json({
        success: true,
        message: "Subscription is active - no credits required",
        credits: 0,
        creditsConsumed: 0,
        subscriptionActive: true,
      });
    }

    // Get current credits
    let credit = await prisma.credit.findFirst({
      where: { organizationId: auth.organizationId },
    });

    if (!credit) {
      return NextResponse.json({ error: "No credits available" }, { status: 400 });
    }

    // Calculate credits to consume
    const creditsToConsume = credits || CREDIT_COSTS[actionType as keyof typeof CREDIT_COSTS] || 0;

    if (credit.credits < creditsToConsume) {
      return NextResponse.json({ 
        error: "Insufficient credits",
        required: creditsToConsume,
        available: credit.credits,
        subscriptionActive: false,
      }, { status: 400 });
    }

    // Consume credits
    credit = await prisma.credit.update({
      where: { id: credit.id },
      data: {
        credits: { decrement: creditsToConsume },
      },
    });

    // Record consumption
    await prisma.creditConsumption.create({
      data: {
        organizationId: auth.organizationId,
        creditId: credit.id,
        actionType,
        creditsConsumed: creditsToConsume,
        details: details || null,
      },
    });

    return NextResponse.json({
      success: true,
      credits: credit.credits,
      creditsConsumed: creditsToConsume,
      subscriptionActive: false,
    });
  } catch (error) {
    console.error("[Credits PATCH]", error);
    return NextResponse.json({ error: "Failed to consume credits" }, { status: 500 });
  }
}

// Get credit consumption history
export async function GET_HISTORY(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");
    const actionType = searchParams.get("actionType");

    const where: any = { organizationId: auth.organizationId };
    if (actionType) where.actionType = actionType;

    const history = await prisma.creditConsumption.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ history });
  } catch (error) {
    console.error("[Credits History]", error);
    return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
  }
}