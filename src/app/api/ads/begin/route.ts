import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { CREDITS_PER_AD, MAX_AD_CREDITS_PER_DAY } from "@/lib/ad-credits";

// POST /api/ads/begin — mint a single-use ad session before showing an ad.
// Returns { sessionId } which the client must return to /api/ads/watch after
// the ad finishes. Credits are granted at claim time, never here.
export async function POST() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Admins have unlimited access — no ad economy applies.
  if (auth.userRole === "admin") {
    return NextResponse.json({ error: "Admins do not need ad credits" }, { status: 400 });
  }

  // Enforce the daily ad-earning cap so the free tier can't be farmed.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const earnedToday = await prisma.adCredit.aggregate({
    where: { organizationId: auth.organizationId, createdAt: { gte: since } },
    _sum: { creditsEarned: true },
  });
  if ((earnedToday._sum.creditsEarned ?? 0) >= MAX_AD_CREDITS_PER_DAY) {
    return NextResponse.json(
      { error: "Daily ad-credit limit reached. Come back tomorrow or upgrade for unlimited use." },
      { status: 429 },
    );
  }

  const session = await prisma.adSession.create({
    data: {
      organizationId: auth.organizationId,
      userId: auth.userId,
      creditsToGrant: CREDITS_PER_AD,
    },
    select: { id: true },
  });

  return NextResponse.json({ sessionId: session.id, minWatchSeconds: 15 });
}
