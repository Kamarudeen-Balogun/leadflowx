import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized", connected: false }, { status: 401 });
  }

  try {
    // Get Twitter account for organization
    const twitterAccount = await prisma.socialAccount.findFirst({
      where: {
        platform: "twitter",
        organizationId: auth.organizationId,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!twitterAccount) {
      return NextResponse.json({
        connected: false,
        account: null,
      });
    }

    return NextResponse.json({
      connected: true,
      account: {
        id: twitterAccount.id,
        username: twitterAccount.username,
        displayName: twitterAccount.displayName,
        isActive: twitterAccount.isActive,
        connectedAt: twitterAccount.createdAt,
      },
    });
  } catch (err) {
    console.error("Twitter status error:", err);
    return NextResponse.json(
      { error: "Failed to fetch Twitter status", connected: false },
      { status: 500 }
    );
  }
}