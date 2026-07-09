import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { getFollowers, searchTweets } from "@/lib/twitter-oauth";
import { getAuthContext } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get Twitter account for organization
    const twitterAccount = await prisma.socialAccount.findFirst({
      where: {
        platform: "twitter",
        organizationId: auth.organizationId,
      },
    });

    if (!twitterAccount) {
      return NextResponse.json(
        { error: "Twitter not connected" },
        { status: 404 }
      );
    }

    // Decrypt access token
    const accessToken = decrypt(twitterAccount.accessToken);

    // Fetch followers
    const followers = await getFollowers(accessToken, twitterAccount.platformAccountId, 100);

    return NextResponse.json({
      followers,
      total: followers.length,
    });
  } catch (err) {
    console.error("Twitter connections error:", err);
    return NextResponse.json(
      { error: "Failed to fetch Twitter followers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get Twitter account for organization
    const twitterAccount = await prisma.socialAccount.findFirst({
      where: {
        platform: "twitter",
        organizationId: auth.organizationId,
      },
    });

    if (!twitterAccount) {
      return NextResponse.json(
        { error: "Twitter not connected" },
        { status: 404 }
      );
    }

    // Decrypt access token
    const accessToken = decrypt(twitterAccount.accessToken);

    // Get request body
    const body = await request.json();
    const { searchQuery, importFollowers = false } = body;

    let followersToImport: { id: string; name: string; username: string; description?: string }[] = [];

    if (importFollowers) {
      // Import followers
      followersToImport = await getFollowers(accessToken, twitterAccount.platformAccountId, 100);
    } else if (searchQuery) {
      // Search for tweets with the query
      const tweets = await searchTweets(accessToken, searchQuery, 100);
      
      // For now, we'll create leads from the tweet authors
      // In a real implementation, you'd want to get user details for each author
      followersToImport = tweets.map((tweet) => ({
        id: tweet.author_id,
        name: `User ${tweet.author_id}`,
        username: `@user${tweet.author_id}`,
        description: `Engaged with: ${searchQuery}`,
      }));
    }

    // Process and import followers as leads
    const importedCount = await Promise.all(
      followersToImport.map(async (follower) => {
        // Check if lead already exists
        const email = `${follower.username.replace(/^@/, "")}@twitter.com`;

        const existingLead = await prisma.lead.findFirst({
          where: {
            email,
            organizationId: auth.organizationId,
          },
        });

        if (existingLead) {
          return 0; // Lead already exists
        }

        // Create new lead from follower
        await prisma.lead.create({
          data: {
            name: follower.name,
            email: email,
            title: follower.description || null,
            company: null,
            location: null,
            twitter: `https://twitter.com/${follower.username.replace(/^@/, "")}`,
            source: "TWITTER",
            pipelineStage: "INBOUND",
            organizationId: auth.organizationId,
          },
        });

        return 1;
      })
    );

    const totalImported = importedCount.reduce((sum: number, count: number) => sum + count, 0);

    // Update last sync time
    await prisma.socialAccount.update({
      where: { id: twitterAccount.id },
      data: { lastSyncAt: new Date() },
    });

    return NextResponse.json({
      success: true,
      imported: totalImported,
      total: followersToImport.length,
    });
  } catch (err) {
    console.error("Twitter import error:", err);
    return NextResponse.json(
      { error: "Failed to import Twitter followers" },
      { status: 500 }
    );
  }
}