import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import {
  CREDITS_PER_AD,
  MIN_WATCH_SECONDS,
  SESSION_MAX_AGE_SECONDS,
  MAX_AD_CREDITS_PER_DAY,
} from "@/lib/ad-credits";

// Claim a rewarded-ad session and grant credits.
//
// SECURITY: credits are granted ONLY for a valid, server-issued, unclaimed
// AdSession (minted by POST /api/ads/begin) that is old enough to reflect a real
// watch and not stale. This replaces the old flow that granted credits from a
// bare client POST — which let anyone mint unlimited credits in a loop.
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Admins have unlimited access — no ads, no credits needed.
    if (auth.userRole === "admin") {
      return NextResponse.json({
        success: true,
        credits: 0,
        creditsEarned: 0,
        message: "Admin users have unlimited access — no need to watch ads!",
        isAdmin: true,
      });
    }

    const body = await request.json().catch(() => ({}));
    const sessionId = String(body.sessionId || "");
    if (!sessionId) {
      return NextResponse.json({ error: "Missing ad session" }, { status: 400 });
    }

    // The session must belong to this user/org, exist, and be unclaimed.
    const session = await prisma.adSession.findFirst({
      where: { id: sessionId, organizationId: auth.organizationId, userId: auth.userId },
    });
    if (!session) {
      return NextResponse.json({ error: "Invalid ad session" }, { status: 404 });
    }
    if (session.claimedAt) {
      return NextResponse.json({ error: "This ad has already been credited" }, { status: 409 });
    }

    const ageSeconds = (Date.now() - session.issuedAt.getTime()) / 1000;
    if (ageSeconds < MIN_WATCH_SECONDS) {
      return NextResponse.json(
        { error: `Please finish watching the ad before claiming credits.` },
        { status: 425 },
      );
    }
    if (ageSeconds > SESSION_MAX_AGE_SECONDS) {
      return NextResponse.json({ error: "Ad session expired — please watch again." }, { status: 410 });
    }

    // Enforce a per-org daily cap so the free tier can't be farmed indefinitely.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const earnedToday = await prisma.adCredit.aggregate({
      where: { organizationId: auth.organizationId, createdAt: { gte: since } },
      _sum: { creditsEarned: true },
    });
    const alreadyEarned = earnedToday._sum.creditsEarned ?? 0;
    if (alreadyEarned >= MAX_AD_CREDITS_PER_DAY) {
      // Claim the session so it can't be reused, but grant nothing.
      await prisma.adSession.update({ where: { id: session.id }, data: { claimedAt: new Date() } });
      return NextResponse.json(
        { error: "Daily ad-credit limit reached. Come back tomorrow or upgrade for unlimited use." },
        { status: 429 },
      );
    }

    // Grant no more than the remaining daily allowance.
    const grant = Math.min(CREDITS_PER_AD, MAX_AD_CREDITS_PER_DAY - alreadyEarned);

    // Claim + grant atomically-ish: mark the session claimed first so a race
    // can't double-spend it, then credit.
    const claimed = await prisma.adSession.updateMany({
      where: { id: session.id, claimedAt: null },
      data: { claimedAt: new Date(), creditsToGrant: grant },
    });
    if (claimed.count === 0) {
      return NextResponse.json({ error: "This ad has already been credited" }, { status: 409 });
    }

    let credit = await prisma.credit.findFirst({ where: { organizationId: auth.organizationId } });
    if (!credit) {
      credit = await prisma.credit.create({
        data: { organizationId: auth.organizationId, credits: grant },
      });
    } else {
      credit = await prisma.credit.update({
        where: { id: credit.id },
        data: { credits: { increment: grant } },
      });
    }

    await prisma.adCredit.create({
      data: {
        organizationId: auth.organizationId,
        creditId: credit.id,
        adViews: 1,
        creditsEarned: grant,
        adPlatform: session.adPlatform,
      },
    });

    return NextResponse.json({
      success: true,
      credits: credit.credits,
      creditsEarned: grant,
      message: "Thanks for watching! Credits added to your account.",
    });
  } catch (error) {
    console.error("[Ads Watch POST]", error);
    return NextResponse.json({ error: "Failed to process ad view" }, { status: 500 });
  }
}
