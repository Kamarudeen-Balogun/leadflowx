import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { CREDIT_COSTS, resolveCreditsToConsume } from "@/lib/credit-costs";
import { subscriptionEnded as isSubscriptionEnded } from "@/lib/subscription-status";

// Note: Edge runtime disabled for Prisma compatibility
// export const runtime = 'edge';

// Get current credit balance
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Check if user is a platform admin - admins have unlimited access
    const isAdmin = auth.isPlatformAdmin;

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

// Adding credits directly is intentionally NOT allowed from the client — that
// was a mint-your-own-credits exploit. Credits are only added by the server-side
// ad-claim flow (POST /api/ads/watch, gated by a signed AdSession) or by billing
// on subscription. This handler is kept as an explicit 405 so the route is
// documented rather than silently missing.
export async function POST() {
  return NextResponse.json(
    { error: "Credits cannot be added directly. Watch an ad or subscribe." },
    { status: 405 },
  );
}

// Consume credits for an action
export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Admin users have unlimited access - no credits consumed
    if (auth.isPlatformAdmin) {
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

    // Calculate credits to consume. An explicit `credits` override MUST be a
    // positive integer — a negative value used to flow into the Prisma
    // `decrement` below, and decrementing by a negative ADDS to the balance
    // (credit-minting exploit, SEC-007). resolveCreditsToConsume rejects any
    // non-positive / non-integer override.
    let creditsToConsume: number;
    try {
      creditsToConsume = resolveCreditsToConsume(actionType, credits);
    } catch {
      return NextResponse.json(
        { error: "`credits` must be a positive integer" },
        { status: 400 },
      );
    }

    if (creditsToConsume <= 0) {
      return NextResponse.json({ error: "Invalid action type" }, { status: 400 });
    }

    if (credit.credits < creditsToConsume) {
      return NextResponse.json({ 
        error: "Insufficient credits",
        required: creditsToConsume,
        available: credit.credits,
        subscriptionActive: false,
      }, { status: 400 });
    }

    // Consume credits — atomic decrement guarded on balance (SEC-A14). The WHERE
    // re-checks `credits >= cost` inside the UPDATE so concurrent consumers can't
    // both pass a stale read and take the balance negative.
    const applied = await prisma.credit.updateMany({
      where: { id: credit.id, credits: { gte: creditsToConsume } },
      data: { credits: { decrement: creditsToConsume } },
    });
    if (applied.count === 0) {
      return NextResponse.json({
        error: "Insufficient credits",
        required: creditsToConsume,
        available: credit.credits,
        subscriptionActive: false,
      }, { status: 400 });
    }
    // Re-read the post-decrement balance for the response.
    credit = (await prisma.credit.findUnique({ where: { id: credit.id } }))!;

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