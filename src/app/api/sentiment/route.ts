import { NextRequest, NextResponse } from "next/server";
import { callAI } from "@/lib/ai-agent";
import { getAuthContext } from "@/lib/auth";

export async function POST(request: NextRequest) {
  // Paid AI call — authenticated users only. (No in-app caller relies on this
  // being public; email-webhook does its own inline sentiment analysis.)
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { emailBody, emailSubject, leadName, companyName } = body;

  if (!emailBody) {
    return NextResponse.json({ error: "emailBody is required" }, { status: 400 });
  }

  try {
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

Subject: ${emailSubject || "(no subject)"}
From: ${leadName || "Lead"} at ${companyName || "Company"}

Reply:
${emailBody}`,
      },
    ], { organizationId: auth.organizationId });

    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return NextResponse.json(parsed);
  } catch (err: any) {
    console.error("Sentiment analysis failed:", err);
    return NextResponse.json({
      sentiment: "neutral",
      confidence: 0,
      summary: "Failed to analyze sentiment",
      suggestedAction: "manual_review",
      urgency: "low",
      keyPoints: [],
    });
  }
}
