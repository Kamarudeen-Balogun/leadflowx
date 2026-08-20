import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { callAI } from "@/lib/ai-agent";
import { createNotification } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const {
    leadId,
    fromEmail,
    fromName,
    subject,
    body: emailBody,
    inReplyTo,
  } = body;

  if (!leadId || !emailBody) {
    return NextResponse.json({ error: "leadId and body are required" }, { status: 400 });
  }

  try {
    // Find the lead scoped to org
    const lead = await prisma.lead.findFirst({ where: { id: leadId, organizationId: auth.organizationId } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Analyze sentiment
    const sentimentResult = await analyzeSentiment(emailBody, subject, lead.name, lead.company || "", auth.organizationId);

    // Create notification based on sentiment
    const notificationType = getNotificationType(sentimentResult.sentiment);
    const notificationTitle = getNotificationTitle(sentimentResult.sentiment, lead.name);
    const notificationMessage = `${sentimentResult.summary} Suggested action: ${formatAction(sentimentResult.suggestedAction)}`;

    await createNotification({
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      leadId: lead.id,
      organizationId: auth.organizationId,
      data: {
        sentiment: sentimentResult.sentiment,
        confidence: sentimentResult.confidence,
        suggestedAction: sentimentResult.suggestedAction,
        urgency: sentimentResult.urgency,
        keyPoints: sentimentResult.keyPoints,
        fromEmail,
        fromName,
        subject,
      },
    });

    // Auto-pause sequence if negative or not interested
    if (sentimentResult.sentiment === "negative" || sentimentResult.sentiment === "not_interested") {
      const sequence = await prisma.emailSequence.findFirst({ where: { leadId: lead.id, status: "active" } });
      if (sequence) {
        await prisma.emailSequence.update({
          where: { id: sequence.id },
          data: { status: "cancelled" },
        });
        await prisma.sequenceEmail.updateMany({
          where: { sequenceId: sequence.id, status: { in: ["draft", "ready"] } },
          data: { status: "cancelled" },
        });
      }
    }

    // Update lead status if interested
    if (sentimentResult.sentiment === "interested" || sentimentResult.sentiment === "positive") {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { pipelineStage: "READY_FOR_HUMAN" },
      });
    }

    return NextResponse.json({
      success: true,
      sentiment: sentimentResult.sentiment,
      notificationCreated: true,
    });
  } catch (err: any) {
    console.error("Failed to process email reply:", err);
    return NextResponse.json({ error: "Failed to process reply" }, { status: 500 });
  }
}

async function analyzeSentiment(
  emailBody: string,
  subject: string,
  leadName: string,
  companyName: string,
  organizationId?: string
) {
  const result = await callAI([
    {
      role: "system",
      content: `You are a B2B sales email sentiment analyzer. Analyze the reply and classify it.

Respond in JSON format:
{
  "sentiment": "positive" | "negative" | "neutral" | "interested" | "not_interested" | "busy" | "asking_questions",
  "confidence": 0-100,
  "summary": "Brief summary of the reply (1-2 sentences)",
  "suggestedAction": "schedule_call" | "send_info" | "follow_up_later" | "remove_from_sequence" | "manual_review",
  "urgency": "low" | "medium" | "high",
  "keyPoints": ["point1", "point2"]
}

Sentiment guide:
- positive: Enthusiastic, wants to move forward
- interested: Showing interest but not committed yet
- asking_questions: Has questions that need answers
- neutral: Polite but non-committal
- busy: Interested but timing is wrong
- not_interested: Clearly not interested
- negative: Angry, frustrated, or offended`,
    },
    {
      role: "user",
      content: `Analyze this email reply:

Subject: ${subject || "(no subject)"}
From: ${leadName || "Lead"} at ${companyName || "Company"}

Reply:
${emailBody}`,
    },
  ], { organizationId });

  const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  return JSON.parse(cleaned);
}

function getNotificationType(sentiment: string): string {
  if (sentiment === "positive" || sentiment === "interested") return "reply_positive";
  if (sentiment === "negative" || sentiment === "not_interested") return "reply_negative";
  if (sentiment === "asking_questions") return "reply_questions";
  return "reply_received";
}

function getNotificationTitle(sentiment: string, leadName: string): string {
  const titles: Record<string, string> = {
    positive: `${leadName} is ready to move forward!`,
    interested: `${leadName} is interested`,
    asking_questions: `${leadName} has questions`,
    busy: `${leadName} is busy right now`,
    neutral: `Reply from ${leadName}`,
    not_interested: `${leadName} is not interested`,
    negative: `Negative reply from ${leadName}`,
  };
  return titles[sentiment] || `Reply from ${leadName}`;
}

function formatAction(action: string): string {
  const actions: Record<string, string> = {
    schedule_call: "Schedule a call",
    send_info: "Send more information",
    follow_up_later: "Follow up later",
    remove_from_sequence: "Remove from sequence",
    manual_review: "Manual review needed",
  };
  return actions[action] || action;
}
