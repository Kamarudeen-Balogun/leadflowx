import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
    if (auth.isPlatformAdmin) {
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
    //
    // SEC-A27: the cap check, the single-use session claim, and the credit grant
    // all run in ONE serializable transaction. Previously the cap was a
    // check-then-act — the daily sum was read, then the claim/grant happened as
    // separate statements — so concurrent claims with DISTINCT sessionIds each
    // read the same pre-write sum and all granted, blowing past the 40/day cap.
    // Under Serializable, overlapping claims that both read the daily total and
    // both insert conflict; the loser aborts (P2034) and is asked to retry, by
    // which point the total reflects the winner's grant and the cap holds. Since
    // legitimate use is one ad at a time, a real user never hits the conflict —
    // only a concurrent farming burst does, which is exactly what we want to fail.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    let outcome:
      | { kind: "already_claimed" }
      | { kind: "capped" }
      | { kind: "granted"; grant: number; credits: number };
    try {
      outcome = await prisma.$transaction(
        async (tx) => {
          // Claim the session (single-use). If already claimed, stop — no grant.
          const claimed = await tx.adSession.updateMany({
            where: { id: session.id, claimedAt: null },
            data: { claimedAt: new Date() },
          });
          if (claimed.count === 0) {
            return { kind: "already_claimed" as const };
          }

          // Re-read today's earnings INSIDE the txn so the decision is atomic.
          const earnedToday = await tx.adCredit.aggregate({
            where: { organizationId: auth.organizationId, createdAt: { gte: since } },
            _sum: { creditsEarned: true },
          });
          const alreadyEarned = earnedToday._sum.creditsEarned ?? 0;
          if (alreadyEarned >= MAX_AD_CREDITS_PER_DAY) {
            // Session stays claimed (can't be reused) but nothing is granted.
            return { kind: "capped" as const };
          }

          // Grant no more than the remaining daily allowance.
          const grant = Math.min(CREDITS_PER_AD, MAX_AD_CREDITS_PER_DAY - alreadyEarned);

          let credit = await tx.credit.findFirst({ where: { organizationId: auth.organizationId } });
          if (!credit) {
            credit = await tx.credit.create({
              data: { organizationId: auth.organizationId, credits: grant },
            });
          } else {
            credit = await tx.credit.update({
              where: { id: credit.id },
              data: { credits: { increment: grant } },
            });
          }

          await tx.adCredit.create({
            data: {
              organizationId: auth.organizationId,
              creditId: credit.id,
              adViews: 1,
              creditsEarned: grant,
              adPlatform: session.adPlatform,
            },
          });

          await tx.adSession.update({
            where: { id: session.id },
            data: { creditsToGrant: grant },
          });

          return { kind: "granted" as const, grant, credits: credit.credits };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (txErr) {
      // Serialization failure (P2034) means concurrent claims collided — the cap
      // is doing its job. The aborted txn rolled the claim back, so the session
      // was NOT consumed; ask the caller to retry.
      if (txErr instanceof Prisma.PrismaClientKnownRequestError && txErr.code === "P2034") {
        return NextResponse.json(
          { error: "Too many simultaneous claims — please try again in a moment." },
          { status: 429 },
        );
      }
      throw txErr;
    }

    if (outcome.kind === "already_claimed") {
      return NextResponse.json({ error: "This ad has already been credited" }, { status: 409 });
    }
    if (outcome.kind === "capped") {
      return NextResponse.json(
        { error: "Daily ad-credit limit reached. Come back tomorrow or upgrade for unlimited use." },
        { status: 429 },
      );
    }

    return NextResponse.json({
      success: true,
      credits: outcome.credits,
      creditsEarned: outcome.grant,
      message: "Thanks for watching! Credits added to your account.",
    });
  } catch (error) {
    console.error("[Ads Watch POST]", error);
    return NextResponse.json({ error: "Failed to process ad view" }, { status: 500 });
  }
}
