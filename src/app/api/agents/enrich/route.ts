import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { enrichLead } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { consumeCredits } from "@/lib/credits";
import { CREDIT_COSTS } from "@/lib/credit-costs";
import { checkRateLimit } from "@/lib/sanitize";

// Deep research runs synchronously here (crawl + up to two AI calls). Give it
// the full Vercel Hobby ceiling; enrichLead's own deadline budget keeps the
// real runtime well under this. Mirrors vercel.json's /api/agents/** setting.
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit this paid AI call per org (SEC-A12) — one enrich = one upstream
  // provider request, so an unthrottled endpoint is a cost-amplification vector.
  const rl = checkRateLimit(`ai_enrich_${auth.organizationId}`, 30, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly.", retryAfter: Math.ceil((rl.resetTime - Date.now()) / 1000) },
      { status: 429 },
    );
  }

  // Guard the body parse — a malformed/empty body must be a 400, not an
  // unhandled 500. Kept as the same loosely-typed shape as before.
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { leadId, name, company, email, title, linkedin, companyWebsite } = body;

  if (!leadId && !name) {
    return NextResponse.json({ error: "leadId or name is required" }, { status: 400 });
  }

  let lead;
  if (leadId) {
    lead = await prisma.lead.findFirst({ where: { id: leadId, organizationId: auth.organizationId } });
    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  // Meter the AI call (SEC-A12). Admins are exempt; consumeCredits is a no-op
  // while the subscription/trial is active, so this only charges once the org
  // has lapsed — and blocks with 402 when it can no longer afford the call.
  if (!auth.isPlatformAdmin) {
    const charged = await consumeCredits(auth.organizationId, "ENRICH_LEAD", CREDIT_COSTS.ENRICH_LEAD, "AI enrichment");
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
    email: lead?.email || email,
    title: lead?.title || title,
    linkedin: lead?.linkedin || linkedin,
    companyWebsite: companyWebsite || undefined,
  };

  const actionId = `action-${Date.now()}`;
  await prisma.agentAction.create({
    data: {
      id: actionId,
      agentType: "WEB_SCRAPER",
      action: "ENRICHMENT",
      status: "RUNNING",
      input: JSON.stringify(leadData),
      leadId: lead?.id || "pending",
    },
  });

  try {
    const result = await enrichLead(leadData, auth.organizationId);

    if (lead) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiContextSummary: result.contextSummary,
          aiSignals: JSON.stringify(result.signals),
          aiResearchData: result.researchData,
          aiProcessing: false,
          pipelineStage: "AI_QUALIFYING",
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
          type: "LEAD_ENRICHED",
          title: `AI enriched ${lead.name}`,
          data: JSON.stringify(result),
          leadId: lead.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      leadId: lead?.id,
      contextSummary: result.contextSummary,
      signals: result.signals,
      researchData: result.researchData,
    });
  } catch (error) {
    // Raw provider detail is logged inside callAI; keep only a friendly,
    // classified message in the stored action + the response (never raw JSON).
    console.error("[agents/enrich] failed:", error instanceof Error ? error.message : error);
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
