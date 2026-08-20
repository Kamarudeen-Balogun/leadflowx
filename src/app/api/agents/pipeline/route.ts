import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PipelineStage } from "@prisma/client";
import { getAuthContext } from "@/lib/auth";
import { enrichLead, scoreIntent, draftOutreach } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { createNotification } from "@/lib/notifications";
import { consumeCredits } from "@/lib/credits";
import { CREDIT_COSTS } from "@/lib/credit-costs";
import { checkRateLimit } from "@/lib/sanitize";

// GET: List leads ready for processing (for Make.com polling)
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const stageParam = request.nextUrl.searchParams.get("stage") || "INBOUND";
  const stage = stageParam as PipelineStage;

  const leads = await prisma.lead.findMany({
    where: {
      organizationId: auth.organizationId,
      pipelineStage: stage,
      unsubscribed: false,
      ...(stage === "INBOUND" ? { aiProcessing: true } : {}),
    },
    take: 5,
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ leads: leads.map((l) => ({
    leadId: l.id,
    name: l.name,
    email: l.email,
    company: l.company,
    title: l.title,
    linkedin: l.linkedin,
    bio: l.bio,
    industry: l.industry,
    companySize: l.companySize,
    companyWebsite: l.companyWebsite,
    interests: l.interests,
    stage: l.pipelineStage,
    intentScore: l.intentScore,
    aiContextSummary: l.aiContextSummary,
  }))});
}

// POST: Run full pipeline for a lead (enrich → score → draft)
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit the pipeline per org (SEC-A12) — one run fans out to up to three
  // upstream AI calls, so this is the heaviest cost vector of the agent routes.
  const rl = checkRateLimit(`ai_pipeline_${auth.organizationId}`, 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly.", retryAfter: Math.ceil((rl.resetTime - Date.now()) / 1000) },
      { status: 429 },
    );
  }

  const body = await request.json();
  const { leadId, step, companyWebsite } = body;

  if (!leadId) {
    return NextResponse.json({ error: "leadId is required" }, { status: 400 });
  }

  const lead = await prisma.lead.findFirst({ where: { id: leadId, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  if (lead.unsubscribed) {
    return NextResponse.json({ error: "Lead is unsubscribed", skipped: true });
  }

  // Meter the pipeline once, up front (SEC-A12) — but only when at least one AI
  // step will actually run, so a fully-cached lead (nothing to do) is never
  // billed. Admin-exempt; consumeCredits no-ops while the subscription/trial is
  // active, so this only bites once the org has lapsed and is out of credits.
  const willEnrich = (!step || step === "enrich") && !lead.aiContextSummary;
  const willScore = (!step || step === "score") && lead.intentScore === 0;
  const willDraft = (!step || step === "draft") && lead.intentScore >= 80 && !lead.outreachSubject;
  if (!auth.isPlatformAdmin && (willEnrich || willScore || willDraft)) {
    const charged = await consumeCredits(auth.organizationId, "WORKFLOW_RUN", CREDIT_COSTS.WORKFLOW_RUN, "AI pipeline run");
    if (!charged.success) {
      return NextResponse.json(
        { error: "Your free trial has ended and you're out of credits. Watch an ad or upgrade to keep using AI.", reason: "insufficient_credits" },
        { status: 402 },
      );
    }
  }

  const result: Record<string, any> = { leadId, steps: [] };
  let researchData = lead.aiResearchData || "";

  // Common lead input for AI calls
  const leadInput = {
    name: lead.name,
    company: lead.company || "Unknown",
    email: lead.email,
    title: lead.title || undefined,
    linkedin: lead.linkedin || undefined,
    bio: lead.bio || undefined,
    notes: lead.notes || undefined,
    industry: lead.industry || undefined,
    companySize: lead.companySize || undefined,
    companyWebsite: companyWebsite || lead.companyWebsite || undefined,
    interests: lead.interests || undefined,
    phone: lead.phone || undefined,
    location: lead.location || undefined,
  };

  // Step 1: Enrich (if not yet enriched)
  if (!step || step === "enrich") {
    if (!lead.aiContextSummary) {
      try {
        await prisma.agentAction.create({
          data: {
            agentType: "WEB_SCRAPER",
            action: "ENRICHMENT",
            status: "RUNNING",
            input: JSON.stringify({ leadId }),
            leadId: lead.id,
          },
        });

        const enriched = await enrichLead(leadInput, auth.organizationId);

        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            aiContextSummary: enriched.contextSummary,
            aiSignals: JSON.stringify(enriched.signals),
            aiResearchData: enriched.researchData,
            pipelineStage: "AI_QUALIFYING",
            aiProcessing: false,
          },
        });

        result.steps.push({
          step: "enrich",
          status: "done",
          contextSummary: enriched.contextSummary,
          signals: enriched.signals,
        });
        lead.aiContextSummary = enriched.contextSummary;
        lead.aiSignals = JSON.stringify(enriched.signals);
        lead.pipelineStage = "AI_QUALIFYING";
        researchData = enriched.researchData;

        // Update AgentAction to COMPLETED
        await prisma.agentAction.updateMany({
          where: { leadId: lead.id, agentType: "WEB_SCRAPER", status: "RUNNING" },
          data: { status: "COMPLETED", completedAt: new Date(), output: JSON.stringify({ contextSummary: enriched.contextSummary }) },
        });
      } catch (error) {
        console.error("[agents/pipeline] enrich failed:", error instanceof Error ? error.message : error);
        result.steps.push({ step: "enrich", status: "error", error: friendlyAiError(error) });
        // Continue to scoring even if enrichment partially fails
        if (!lead.aiContextSummary) {
          lead.aiContextSummary = "Enrichment failed — scoring with available data.";
        }
      }
    } else {
      result.steps.push({ step: "enrich", status: "skipped", reason: "already enriched" });
      researchData = lead.aiResearchData || "";
    }
  }

  // Step 2: Score intent (if not yet scored)
  if (!step || step === "score") {
    if (lead.intentScore === 0) {
      try {
        const signals = typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : (lead.aiSignals || []);

        const scored = await scoreIntent({
          name: lead.name,
          company: lead.company || "Unknown",
          title: lead.title || undefined,
          contextSummary: lead.aiContextSummary || "",
          signals,
          researchData,
          bio: lead.bio || undefined,
          industry: lead.industry || undefined,
          companySize: lead.companySize || undefined,
        }, auth.organizationId);

        let newStage = lead.pipelineStage;
        if (scored.score >= 80) newStage = "HIGH_INTENT";
        else if (scored.score >= 50) newStage = "AI_QUALIFYING";
        else newStage = "INBOUND";

        await prisma.lead.update({
          where: { id: lead.id },
          data: { intentScore: scored.score, pipelineStage: newStage },
        });

        result.steps.push({ step: "score", status: "done", score: scored.score, reasoning: scored.reasoning });
        lead.intentScore = scored.score;
        lead.pipelineStage = newStage;
      } catch (error) {
        console.error("[agents/pipeline] score failed:", error instanceof Error ? error.message : error);
        result.steps.push({ step: "score", status: "error", error: friendlyAiError(error) });
      }
    } else {
      result.steps.push({ step: "score", status: "skipped", reason: "already scored", score: lead.intentScore });
    }
  }

  // Step 3: Draft outreach (if high intent and no draft yet)
  if (!step || step === "draft") {
    if (lead.intentScore >= 80 && !lead.outreachSubject) {
      try {
        const signals = typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : (lead.aiSignals || []);

        const drafted = await draftOutreach({
          name: lead.name,
          company: lead.company || "Unknown",
          title: lead.title || undefined,
          contextSummary: lead.aiContextSummary || "",
          signals,
          researchData,
          bio: lead.bio || undefined,
          interests: lead.interests || undefined,
          industry: lead.industry || undefined,
        }, auth.organizationId);

        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            outreachSubject: drafted.subject,
            outreachBody: drafted.body,
            outreachConfidence: drafted.confidence,
          },
        });

        result.steps.push({ step: "draft", status: "done", subject: drafted.subject, confidence: drafted.confidence });
      } catch (error) {
        console.error("[agents/pipeline] draft failed:", error instanceof Error ? error.message : error);
        result.steps.push({ step: "draft", status: "error", error: friendlyAiError(error) });
      }
    } else {
      result.steps.push({
        step: "draft",
        status: "skipped",
        reason: lead.intentScore < 80 ? "score below 80" : "draft exists",
      });
    }
  }

  // Create notification for high-intent leads
  if (lead.intentScore >= 80) {
    const existingNotif = await prisma.notification.findFirst({
      where: { leadId: lead.id, type: "high_intent", organizationId: auth.organizationId },
    });
    if (!existingNotif) {
      await createNotification({
        type: "high_intent",
        title: "High Intent Lead Ready",
        message: `${lead.name} (${lead.company}) scored ${lead.intentScore}/100. Outreach draft ready for review.`,
        leadId: lead.id,
        organizationId: auth.organizationId,
      });
    }
  }

  const updatedLead = await prisma.lead.findUnique({ where: { id: lead.id } });

  return NextResponse.json({
    ...result,
    score: updatedLead?.intentScore ?? lead.intentScore,
    stage: updatedLead?.pipelineStage ?? lead.pipelineStage,
    name: lead.name,
    email: lead.email,
    company: lead.company,
  });
}
