import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// Ad credit rates (credits earned per ad view)
// These can be adjusted based on actual ad platform payouts
const AD_CREDIT_RATES = {
  ADSENSE: 0.5,           // Google AdSense - $0.50 per 1000 views = $0.0005 per view
  PROPELLER: 0.3,         // PropellerAds - lower RPM but high fill rate
  ADTHOR: 0.4,            // AdThor - mid-range
  CUSTOM: 0.25,           // Custom ads - lower rate
};

// Watch an ad and earn credits
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Admin users don't need to watch ads - they have unlimited access
    if (auth.userRole === 'admin') {
      return NextResponse.json({
        success: true,
        credits: 0,
        creditsEarned: 0,
        message: "Admin users have unlimited access - no need to watch ads!",
        isAdmin: true,
      });
    }

    const body = await request.json();
    const { adPlatform = "ADSENSE", adDuration = 30 } = body;

    // Validate ad platform
    const validPlatforms = Object.keys(AD_CREDIT_RATES);
    if (!validPlatforms.includes(adPlatform)) {
      return NextResponse.json({ error: "Invalid ad platform" }, { status: 400 });
    }

    // Calculate credits earned
    const creditsEarned = AD_CREDIT_RATES[adPlatform as keyof typeof AD_CREDIT_RATES];

    // Update or create credit entry
    let credit = await prisma.credit.findFirst({
      where: { organizationId: auth.organizationId },
    });

    if (!credit) {
      credit = await prisma.credit.create({
        data: {
          organizationId: auth.organizationId,
          credits: creditsEarned,
        },
      });
    } else {
      credit = await prisma.credit.update({
        where: { id: credit.id },
        data: {
          credits: { increment: creditsEarned },
        },
      });
    }

    // Record ad credit
    await prisma.adCredit.create({
      data: {
        organizationId: auth.organizationId,
        creditId: credit.id,
        adViews: 1,
        creditsEarned: creditsEarned,
        adPlatform,
      },
    });

    return NextResponse.json({
      success: true,
      credits: credit.credits,
      creditsEarned,
      adPlatform,
      message: "Thanks for watching the ad! Credits added to your account.",
    });
  } catch (error) {
    console.error("[Ads Watch POST]", error);
    return NextResponse.json({ error: "Failed to process ad view" }, { status: 500 });
  }
}

// Get available ad platforms
export async function GET(request: NextRequest) {
  try {
    return NextResponse.json({
      platforms: Object.entries(AD_CREDIT_RATES).map(([name, rate]) => ({
        name,
        rate,
        creditsPerView: rate,
        description: name === "ADSENSE" 
          ? "Google AdSense - High quality ads, moderate payout"
          : name === "PROPELLER"
          ? "PropellerAds - High fill rate, lower payout"
          : name === "ADTHOR"
          ? "AdThor - Balanced performance"
          : "Custom ad network",
      })),
    });
  } catch (error) {
    console.error("[Ads Platforms GET]", error);
    return NextResponse.json({ error: "Failed to fetch ad platforms" }, { status: 500 });
  }
}