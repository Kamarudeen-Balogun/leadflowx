import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { scoreIntent } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { consumeCredits } from "@/lib/credits";
import { CREDIT_COSTS } from "@/lib/credit-costs";
import { checkRateLimit } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit this paid AI call per org (SEC-A12).
  const rl = checkRateLimit(`ai_score_${auth.organizationId}`, 30, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly.", retryAfter: Math.ceil((rl.resetTime - Date.now()) / 1000) },
      { status: 429 },
    );
  }

  const body = await request.json();
  const { leadId, name, company, title, contextSummary, signals } = body;

  if (!leadId && !name) {
    return NextResponse.json({ error: "leadId or name is required" }, { status: 400 });
  }

  let lead;
  if (leadId) {
    lead = await prisma.lead.findFirst({ where: { id: leadId, organizationId: auth.organizationId } });
    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  // Meter the AI call (SEC-A12) — admin-exempt, subscription-gated, 402 when lapsed and out of credits.
  if (!auth.isPlatformAdmin) {
    const charged = await consumeCredits(auth.organizationId, "AI_SCORING", CREDIT_COSTS.AI_SCORING, "AI intent scoring");
    if (!charged.success) {
      return NextResponse.json(
        { error: "Your free trial has ended and you're out of credits. Watch an ad or upgrade to keep using AI.", reason: "insufficient_credits" },
        { status: 402 },
      );
    }
  }

  const leadData = {
    name: lead?.name || name,
    company: lead?.company || company || "Unknown",
    title: lead?.title || title,
    contextSummary: lead?.aiContextSummary || contextSummary,
    signals: lead?.aiSignals ? JSON.parse(lead.aiSignals) : signals || [],
  };

  const actionId = `action-${Date.now()}`;
  await prisma.agentAction.create({
    data: {
      id: actionId,
      agentType: "INTENT_SCORER",
      action: "INTENT_SCORING",
      status: "RUNNING",
      input: JSON.stringify(leadData),
      leadId: lead?.id || "pending",
    },
  });

  try {
    const result = await scoreIntent(leadData, auth.organizationId);

    if (lead) {
      let newStage = lead.pipelineStage;
      if (result.score >= 80) newStage = "HIGH_INTENT";
      else if (result.score >= 50) newStage = "AI_QUALIFYING";
      else newStage = "INBOUND";

      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          intentScore: result.score,
          pipelineStage: newStage,
        },
      });

      await prisma.agentAction.update({
        where: { id: actionId },
        data: {
          status: "COMPLETED",
          output: JSON.stringify(result),
          completedAt: new Date(),
        },
      });

      await prisma.event.create({
        data: {
          type: "INTENT_SCORED",
          title: `${lead.name} scored ${result.score}/100`,
          data: JSON.stringify(result),
          leadId: lead.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      leadId: lead?.id,
      score: result.score,
      reasoning: result.reasoning,
    });
  } catch (error) {
    console.error("[agents/score] failed:", error instanceof Error ? error.message : error);
    const friendly = friendlyAiError(error);
    await prisma.agentAction.update({
      where: { id: actionId },
      data: {
        status: "FAILED",
        output: JSON.stringify({ error: friendly }),
        completedAt: new Date(),
      },
    });

    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}
