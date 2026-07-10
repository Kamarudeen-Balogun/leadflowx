import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { getAuthContext } from "@/lib/auth";
import { searchTweets, getMentions } from "@/lib/twitter-oauth";

/**
 * Monitor Twitter for leads based on hashtags, keywords, and mentions
 */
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
        isActive: true,
      },
    });

    if (!twitterAccount) {
      return NextResponse.json(
        { error: "Twitter account not connected" },
        { status: 404 }
      );
    }

    // Decrypt access token
    const accessToken = decrypt(twitterAccount.accessToken);

    // Get request body
    const body = await request.json();
    const { query, maxResults = 10, type = "search" } = body;

    if (!query) {
      return NextResponse.json(
        { error: "query parameter is required" },
        { status: 400 }
      );
    }

    let tweets = [];

    if (type === "mentions") {
      // Get mentions of the organization's Twitter account
      tweets = await getMentions(accessToken, twitterAccount.platformAccountId, maxResults);
    } else {
      // Search for tweets with the query
      tweets = await searchTweets(accessToken, query, maxResults);
    }

    // Process tweets and create leads from tweet authors
    const createdLeads = [];
    const processedLeads = [];

    for (const tweet of tweets) {
      const email = `${tweet.author_id}@twitter.com`;

      // Check if lead already exists
      let existingLead = await prisma.lead.findFirst({
        where: {
          email,
          organizationId: auth.organizationId,
        },
      });

      if (!existingLead) {
        // Create new lead from tweet author
        const newLead = await prisma.lead.create({
          data: {
            name: `Twitter User ${tweet.author_id}`,
            email,
            title: `Engaged with: ${query}`,
            company: null,
            location: null,
            twitter: `https://twitter.com/${tweet.author_id}`,
            source: "TWITTER",
            pipelineStage: "INBOUND",
            organizationId: auth.organizationId,
          },
        });
        createdLeads.push(newLead);
        processedLeads.push(newLead);
      } else {
        processedLeads.push(existingLead);
      }

      // Create activity for the lead
      await prisma.leadActivity.create({
        data: {
          leadId: existingLead ? existingLead.id : createdLeads[createdLeads.length - 1].id,
          type: 'twitter_engagement',
          title: `Engaged with: ${query}`,
          data: JSON.stringify({ 
            tweetId: tweet.id,
            text: tweet.text,
            query,
            type 
          }),
        },
      });
    }

    // Update last sync time
    await prisma.socialAccount.update({
      where: { id: twitterAccount.id },
      data: { lastSyncAt: new Date() },
    });

    return NextResponse.json({
      success: true,
      query,
      type,
      results: tweets.length,
      createdLeads: createdLeads.length,
      leads: processedLeads.map((lead: any) => ({
        id: lead.id,
        name: lead.name,
        email: lead.email,
        twitter: lead.twitter,
        source: lead.source,
      })),
    });
  } catch (err: any) {
    console.error("Twitter monitor error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to monitor Twitter" },
      { status: 500 }
    );
  }
}

/**
 * Get recent Twitter activity for the organization
 */
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Get Twitter account for organization
    const twitterAccount = await prisma.socialAccount.findFirst({
      where: {
        platform: "twitter",
        organizationId: auth.organizationId,
        isActive: true,
      },
    });

    if (!twitterAccount) {
      return NextResponse.json(
        { error: "Twitter account not connected" },
        { status: 404 }
      );
    }

    // Get recent Twitter activities for leads in this organization
    const activities = await prisma.leadActivity.findMany({
      where: {
        lead: {
          organizationId: auth.organizationId,
        },
        type: {
          in: ["twitter_engagement", "twitter_post", "twitter_dm_sent", "twitter_follow", "twitter_like"],
        },
      },
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            email: true,
            twitter: true,
            company: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });

    // Get total count
    const total = await prisma.leadActivity.count({
      where: {
        lead: {
          organizationId: auth.organizationId,
        },
        type: {
          in: ["twitter_engagement", "twitter_post", "twitter_dm_sent", "twitter_follow", "twitter_like"],
        },
      },
    });

    return NextResponse.json({
      success: true,
      activities: activities.map((activity: any) => ({
        id: activity.id,
        type: activity.type,
        title: activity.title,
        data: activity.data ? JSON.parse(activity.data) : null,
        createdAt: activity.createdAt,
        lead: activity.lead,
      })),
      total,
      limit,
      offset,
    });
  } catch (err: any) {
    console.error("Twitter activities error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch Twitter activities" },
      { status: 500 }
    );
  }
}