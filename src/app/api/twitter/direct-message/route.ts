import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { getAuthContext } from "@/lib/auth";

/**
 * Send a direct message to a Twitter user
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
        { error: "Twitter account not connected or inactive" },
        { status: 404 }
      );
    }

    // Decrypt access token
    const accessToken = decrypt(twitterAccount.accessToken);

    // Get request body
    const body = await request.json();
    const { userId, username, message, leadId } = body;

    if (!message || (!userId && !username)) {
      return NextResponse.json(
        { error: "message and a recipient (userId or username) are required" },
        { status: 400 }
      );
    }

    // Resolve the recipient's numeric user id. Callers may pass a raw id
    // (e.g. from an imported lead) or a @handle typed in the UI.
    let recipientId: string | undefined = userId;
    if (!recipientId && username) {
      const handle = String(username)
        .replace(/^https?:\/\/(www\.)?twitter\.com\//, "")
        .replace(/^@/, "");
      const userResponse = await fetch(`https://api.twitter.com/2/users/by/username/${handle}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userResponse.ok) {
        return NextResponse.json({ error: `Failed to look up @${handle}` }, { status: 502 });
      }
      const userData = await userResponse.json();
      recipientId = userData.data?.id;
      if (!recipientId) {
        return NextResponse.json({ error: `Twitter user @${handle} not found` }, { status: 404 });
      }
    }

    // Create a DM conversation and send message
    // Twitter API v2 requires creating a conversation first, then sending the message
    const conversationResponse = await fetch("https://api.twitter.com/2/dm_conversations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversation_type: "New",
        participant_ids: [twitterAccount.platformAccountId, recipientId],
        message: {
          text: message,
        },
      }),
    });

    if (!conversationResponse.ok) {
      const error = await conversationResponse.json();
      throw new Error(`Failed to create DM conversation: ${error.errors?.[0]?.message || error.error_description || 'Unknown error'}`);
    }

    const conversationData = await conversationResponse.json();

    // Create activity for the lead — but only if the lead belongs to the
    // caller's organization. Without this scope, an authenticated user could
    // write a fabricated activity row onto any org's lead by passing its id.
    if (leadId) {
      const ownLead = await prisma.lead.findFirst({
        where: { id: leadId, organizationId: auth.organizationId },
        select: { id: true },
      });
      if (ownLead) {
        await prisma.leadActivity.create({
          data: {
            leadId: ownLead.id,
            type: 'twitter_dm_sent',
            title: `Direct message sent to Twitter user`,
            data: JSON.stringify({ userId: recipientId, message }),
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      conversationId: conversationData.data?.id,
      message: "Direct message sent successfully",
    });
  } catch (err: any) {
    console.error("Twitter direct message error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to send direct message" },
      { status: 500 }
    );
  }
}

/**
 * Get Twitter direct messages for the organization
 */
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

    // Get DMs (Twitter API v2)
    // Note: This requires DM read permissions
    const response = await fetch("https://api.twitter.com/2/dm_conversations?max_results=20", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to fetch DMs: ${error.errors?.[0]?.message || 'Unknown error'}`);
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      dms: data.data || [],
    });
  } catch (err: any) {
    console.error("Twitter DM fetch error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to fetch direct messages" },
      { status: 500 }
    );
  }
}