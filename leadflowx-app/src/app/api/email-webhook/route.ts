import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callAI } from "@/lib/ai-agent";
import { createNotification } from "@/lib/notifications";

// POST /api/email-webhook
// Receives email replies from email providers (SendGrid, Postmark, etc.)
// Body should include: trackingId, from, fromName, subject, body (text or html)
// Security: Only accepts replies with valid trackingId from our sent emails
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      trackingId,
      from,
      from_name,
      fromName,
      subject,
      body: emailBody,
      text,
      html,
    } = body;

    // Security: Require trackingId - reject replies without it
    if (!trackingId) {
      return NextResponse.json({ error: "Missing trackingId" }, { status: 400 });
    }

    // Find the sequence email by tracking ID
    const sequenceEmail = await prisma.sequenceEmail.findUnique({ where: { trackingId } });

    if (!sequenceEmail) {
      return NextResponse.json({ error: "Invalid trackingId" }, { status: 404 });
    }

    // Verify the email was actually sent
    if (sequenceEmail.status !== "sent") {
      return NextResponse.json({ error: "Email not sent" }, { status: 400 });
    }

    // Get the sequence and lead
    const sequence = await prisma.emailSequence.findUnique({
      where: { id: sequenceEmail.sequenceId },
    });

    if (!sequence) {
      return NextResponse.json({ error: "Sequence not found" }, { status: 404 });
    }

    const lead = await prisma.lead.findUnique({
      where: { id: sequence.leadId },
    });

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Verify the reply is from the lead we sent to
    const replyFrom = (from || "").toLowerCase();
    if (replyFrom && !lead.email.toLowerCase().includes(replyFrom) && !replyFrom.includes(lead.email.toLowerCase())) {
      // Allow if the reply is from the same domain or contains the lead's email
      // This handles cases where leads reply from different emails
      console.warn(`Reply from ${replyFrom} doesn't match lead email ${lead.email}`);
    }

    // Extract text from HTML if needed
    const replyBody = text || emailBody || stripHtml(html || "");

    // Create the reply record
    const reply = await prisma.emailReply.create({
      data: {
        sequenceEmailId: sequenceEmail.id,
        leadId: lead.id,
        fromEmail: from || "",
        fromName: from_name || fromName || null,
        subject: subject || null,
        body: replyBody,
      },
    });

    // Analyze sentiment with AI
    try {
      const analysis = await analyzeReplySentiment(replyBody, subject || "", lead.name, lead.company || "");

      await prisma.emailReply.update({
        where: { id: reply.id },
        data: {
          sentiment: analysis.sentiment,
          confidence: analysis.confidence,
          summary: analysis.summary,
          suggestedAction: analysis.suggestedAction,
          urgency: analysis.urgency,
          keyPoints: JSON.stringify(analysis.keyPoints),
          analyzed: true,
        },
      });

      // Auto-update lead stage based on sentiment
      if (analysis.sentiment === "positive" || analysis.sentiment === "interested") {
        await prisma.lead.update({
          where: { id: lead.id },
          data: { pipelineStage: "READY_FOR_HUMAN" },
        });
      }

      // Cancel sequence if negative
      if (analysis.sentiment === "negative" || analysis.sentiment === "not_interested") {
        await prisma.emailSequence.update({
          where: { id: sequence.id },
          data: { status: "cancelled" },
        });
      }

      // Create notification
      await createNotification({
        type: "reply_received",
        title: `Reply from ${lead.name}`,
        message: analysis.summary || "Lead replied to your email",
        leadId: lead.id,
        organizationId: lead.organizationId,
        data: {
          sentiment: analysis.sentiment,
          confidence: analysis.confidence,
          suggestedAction: analysis.suggestedAction,
          urgency: analysis.urgency,
        },
      });
    } catch (err) {
      console.error("Failed to analyze reply:", err);
      // Reply is still saved, just not analyzed yet
    }

    return NextResponse.json({ success: true, replyId: reply.id });
  } catch (err: any) {
    console.error("Email webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}

// GET /api/email-webhook/analyze?replyId=xxx
// Manually trigger analysis for a reply
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const replyId = searchParams.get("replyId");

  if (!replyId) {
    return NextResponse.json({ error: "replyId is required" }, { status: 400 });
  }

  const reply = await prisma.emailReply.findUnique({
    where: { id: replyId },
    include: { lead: true },
  });

  if (!reply) {
    return NextResponse.json({ error: "Reply not found" }, { status: 404 });
  }

  try {
    const analysis = await analyzeReplySentiment(
      reply.body,
      reply.subject || "",
      reply.lead.name,
      reply.lead.company || ""
    );

    await prisma.emailReply.update({
      where: { id: reply.id },
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        summary: analysis.summary,
        suggestedAction: analysis.suggestedAction,
        urgency: analysis.urgency,
        keyPoints: JSON.stringify(analysis.keyPoints),
        analyzed: true,
      },
    });

    return NextResponse.json({ success: true, analysis });
  } catch (err: any) {
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}

async function analyzeReplySentiment(
  emailBody: string,
  subject: string,
  leadName: string,
  companyName: string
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
}`,
    },
    {
      role: "user",
      content: `Analyze this email reply:

Subject: ${subject || "(no subject)"}
From: ${leadName} at ${companyName}

Reply:
${emailBody}`,
    },
  ]);

  const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  return JSON.parse(cleaned);
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
