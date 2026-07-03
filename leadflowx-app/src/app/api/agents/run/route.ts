import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { enrichLead, scoreIntent, draftOutreach } from "@/lib/ai-agent";
import { PipelineStage } from "@prisma/client";

const VALID_AGENT_TYPES = ["WEB_SCRAPER", "INTENT_SCORER", "OUTREACH_DRAFTER"];

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { agentType } = body;

  // --- Pre-flight: validate agent type ---
  if (!agentType || !VALID_AGENT_TYPES.includes(agentType)) {
    return NextResponse.json({ error: `Unknown agent type: ${agentType}` }, { status: 400 });
  }

  // --- Pre-flight: validate AI provider configuration ---
  if (!process.env.AWS_BASE_URL || !process.env.AWS_API_KEY) {
    const missing = [
      !process.env.AWS_BASE_URL ? "AWS_BASE_URL" : "",
      !process.env.AWS_API_KEY ? "AWS_API_KEY" : "",
    ].filter(Boolean).join(" and ");
    console.error(`[AgentRun] AI provider not configured. Missing: ${missing}`);
    return NextResponse.json(
      { error: `AI provider not configured. Set ${missing} in .env` },
      { status: 503 }
    );
  }

  // --- Pre-flight: check agent is enabled ---
  const config = await prisma.agentConfig.findUnique({ where: { agentType_organizationId: { agentType, organizationId: auth.organizationId } } });
  if (!config || !config.enabled) {
    return NextResponse.json({ error: "Agent is not enabled" }, { status: 400 });
  }

  try {
    const results = await executeAgent(agentType, auth.organizationId);

    await prisma.agentConfig.update({
      where: { agentType_organizationId: { agentType, organizationId: auth.organizationId } },
      data: { lastRunAt: new Date(), runCount: { increment: 1 } },
    });

    return NextResponse.json(results);
  } catch (error: any) {
    console.error(`[AgentRun] Agent ${agentType} failed:`, error.message);
    console.error(`[AgentRun] Stack:`, error.stack);
    return NextResponse.json(
      { error: error.message, details: "Check server logs for full stack trace" },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// Core execution logic — exported so config route can auto-trigger runs
// ---------------------------------------------------------------------------
export async function executeAgent(agentType: string, organizationId?: string): Promise<any> {
  switch (agentType) {
    case "WEB_SCRAPER":
      return runWebScraper(organizationId);
    case "INTENT_SCORER":
      return runIntentScorer(organizationId);
    case "OUTREACH_DRAFTER":
      return runOutreachDrafter(organizationId);
    default:
      throw new Error(`Unknown agent type: ${agentType}`);
  }
}

// ---------------------------------------------------------------------------
// Auto-run helper: trigger enabled autoRun agents when a new lead enters
// ---------------------------------------------------------------------------
export async function triggerAgentsForLead(leadId: string): Promise<void> {
  try {
    // Look up the lead to get its organizationId
    const lead = await prisma.lead.findUnique({ where: { id: leadId }, select: { organizationId: true } });
    const orgFilter = lead ? { organizationId: lead.organizationId } : {};

    const configs = await prisma.agentConfig.findMany({
      where: { enabled: true, autoRun: true, ...orgFilter },
    });

    if (configs.length === 0) return;

    // Mark the lead for AI processing so agents pick it up
    await prisma.lead.update({
      where: { id: leadId },
      data: { aiProcessing: true },
    });

    console.log(`[AutoRun] Triggering ${configs.length} agent(s) for lead ${leadId}`);

    for (const config of configs) {
      try {
        await executeAgent(config.agentType, config.organizationId || undefined);
        await prisma.agentConfig.update({
          where: { id: config.id },
          data: { lastRunAt: new Date(), runCount: { increment: 1 } },
        });
      } catch (err: any) {
        console.error(`[AutoRun] Agent ${config.agentType} failed for lead ${leadId}:`, err.message);
      }
    }
  } catch (err: any) {
    console.error(`[AutoRun] triggerAgentsForLead failed:`, err.message);
  }
}

async function runWebScraper(organizationId?: string) {
  const leads = await prisma.lead.findMany({
    where: { aiProcessing: true, aiContextSummary: null, ...(organizationId ? { organizationId } : {}) },
    take: 5,
  });

  const results = [];

  for (const lead of leads) {
    try {
      await prisma.agentAction.create({
        data: { agentType: "WEB_SCRAPER", action: "ENRICHMENT", status: "RUNNING", leadId: lead.id },
      });

      const enrichment = await enrichLead({
        name: lead.name,
        company: lead.company || "Unknown",
        email: lead.email,
        title: lead.title || undefined,
        linkedin: lead.linkedin || undefined,
      });

      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiContextSummary: enrichment.contextSummary,
          aiSignals: JSON.stringify(enrichment.signals),
          aiProcessing: false,
          pipelineStage: "AI_QUALIFYING",
        },
      });

      await prisma.agentAction.update({
        where: { id: (await prisma.agentAction.findFirst({ where: { leadId: lead.id, agentType: "WEB_SCRAPER", status: "RUNNING" } }))!.id },
        data: { status: "COMPLETED", output: JSON.stringify(enrichment), completedAt: new Date() },
      });

      await prisma.event.create({
        data: { type: "LEAD_ENRICHED", title: `AI enriched ${lead.name}`, data: JSON.stringify(enrichment), leadId: lead.id },
      });

      results.push({ leadId: lead.id, name: lead.name, status: "enriched" });
    } catch (err: any) {
      console.error(`[AgentRun] Failed to process lead ${lead.id} (${lead.name}):`, err.message);
      console.error(`[AgentRun] Stack:`, err.stack);
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: err.message, stack: err.stack });
    }
  }

  return { agent: "WEB_SCRAPER", processed: results.length, results };
}

async function runIntentScorer(organizationId?: string) {
  const leads = await prisma.lead.findMany({
    where: { pipelineStage: "AI_QUALIFYING", intentScore: 0, aiContextSummary: { not: null }, ...(organizationId ? { organizationId } : {}) },
    take: 5,
  });

  const results = [];

  for (const lead of leads) {
    try {
      const scoring = await scoreIntent({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || undefined,
        signals: lead.aiSignals ? JSON.parse(lead.aiSignals) : [],
      });

      let newStage: PipelineStage = "AI_QUALIFYING";
      if (scoring.score >= 80) newStage = "HIGH_INTENT";

      await prisma.lead.update({
        where: { id: lead.id },
        data: { intentScore: scoring.score, pipelineStage: newStage },
      });

      await prisma.agentAction.create({
        data: {
          agentType: "INTENT_SCORER", action: "INTENT_SCORING", status: "COMPLETED",
          output: JSON.stringify(scoring), leadId: lead.id, completedAt: new Date(),
        },
      });

      await prisma.event.create({
        data: { type: "INTENT_SCORED", title: `${lead.name} scored ${scoring.score}/100`, data: JSON.stringify(scoring), leadId: lead.id },
      });

      results.push({ leadId: lead.id, name: lead.name, score: scoring.score, stage: newStage });
    } catch (err: any) {
      console.error(`[AgentRun] Failed to process lead ${lead.id} (${lead.name}):`, err.message);
      console.error(`[AgentRun] Stack:`, err.stack);
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: err.message, stack: err.stack });
    }
  }

  return { agent: "INTENT_SCORER", processed: results.length, results };
}


async function runOutreachDrafter(organizationId?: string) {
  const leads = await prisma.lead.findMany({
    where: { pipelineStage: "HIGH_INTENT", outreachSubject: null, aiContextSummary: { not: null }, ...(organizationId ? { organizationId } : {}) },
    take: 5,
  });

  const results = [];

  for (const lead of leads) {
    try {
      const draft = await draftOutreach({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || undefined,
        signals: lead.aiSignals ? JSON.parse(lead.aiSignals) : [],
      });

      await prisma.lead.update({
        where: { id: lead.id },
        data: { outreachSubject: draft.subject, outreachBody: draft.body, outreachConfidence: draft.confidence },
      });

      await prisma.agentAction.create({
        data: {
          agentType: "OUTREACH_DRAFTER", action: "OUTREACH_DRAFT", status: "COMPLETED",
          output: JSON.stringify(draft), leadId: lead.id, completedAt: new Date(),
        },
      });

      await prisma.event.create({
        data: { type: "OUTREACH_DRAFTED", title: `Outreach drafted for ${lead.name}`, data: JSON.stringify(draft), leadId: lead.id },
      });

      results.push({ leadId: lead.id, name: lead.name, confidence: draft.confidence });
    } catch (err: any) {
      console.error(`[AgentRun] Failed to process lead ${lead.id} (${lead.name}):`, err.message);
      console.error(`[AgentRun] Stack:`, err.stack);
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: err.message, stack: err.stack });
    }
  }

  return { agent: "OUTREACH_DRAFTER", processed: results.length, results };
}
