import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { enrichLead, scoreIntent, draftOutreach } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { checkRateLimit } from "@/lib/sanitize";
import { processQueue, getQueueStatus } from "@/lib/queue-processor";
import { PipelineStage } from "@prisma/client";

const VALID_AGENT_TYPES = ["WEB_SCRAPER", "INTENT_SCORER", "OUTREACH_DRAFTER"];

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Rate limit agent runs per org (SEC-A12). This route drives a bounded batch
  // (≤5 leads) through the AI helpers; the underlying per-lead cost is metered
  // where those leads originate, so here we throttle rather than charge — an
  // empty queue would otherwise make a flat charge bill for no work done.
  const rl = checkRateLimit(`ai_run_${auth.organizationId}`, 15, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly.", retryAfter: Math.ceil((rl.resetTime - Date.now()) / 1000) },
      { status: 429 },
    );
  }

  const body = await request.json();
  const { agentType } = body;

  // --- Pre-flight: validate agent type ---
  if (!agentType || !VALID_AGENT_TYPES.includes(agentType)) {
    return NextResponse.json({ error: `Unknown agent type: ${agentType}` }, { status: 400 });
  }

  // --- Pre-flight: check agent is enabled ---
  // NOTE: we intentionally do NOT hard-gate on platform env vars here anymore.
  // With bring-your-own-AI, an org can run agents on its own configured provider
  // even when the platform provider is unset. If neither is usable, callAI throws
  // a friendly `not_configured` AiError that surfaces per-lead / in the catch below.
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
  } catch (error) {
    console.error(`[AgentRun] Agent ${agentType} failed:`, error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: friendlyAiError(error) },
      { status: 502 }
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

    for (const config of configs) {
      try {
        await executeAgent(config.agentType, config.organizationId || undefined);
        await prisma.agentConfig.update({
          where: { id: config.id },
          data: { lastRunAt: new Date(), runCount: { increment: 1 } },
        });
      } catch (err: any) {
        console.error(`[AutoRun] Agent ${config.agentType} failed`);
      }
    }
  } catch (err: any) {
    console.error(`[AutoRun] triggerAgentsForLead failed`);
  }
}

async function runWebScraper(organizationId?: string) {
  // Use the queue processor to handle leads from ProcessQueue
  // This ensures consistency with CSV import and other lead sources
  const queueResult = await processQueue(organizationId);
  
  // Get queue status for reporting
  const queueStatus = await getQueueStatus(organizationId);
  
  // Handle case where queue was already processing
  if ('skipped' in queueResult) {
    return { 
      agent: "WEB_SCRAPER", 
      processed: 0,
      succeeded: 0,
      failed: 0,
      skipped: true,
      reason: queueResult.reason,
      queueStatus,
    };
  }
  
  return { 
    agent: "WEB_SCRAPER", 
    processed: queueResult.processed,
    succeeded: queueResult.succeeded,
    failed: queueResult.failed,
    queueStatus,
  };
}

// Legacy function kept for reference - now unused but kept for potential future use
async function _legacyRunWebScraper(organizationId?: string) {
  // Fallback: Check for leads with aiProcessing flag (legacy behavior)
  const leads = await prisma.lead.findMany({
    where: { aiProcessing: true, aiContextSummary: null, ...(organizationId ? { organizationId } : {}) },
    take: 5,
  });

  const results = [];

  for (const lead of leads) {
    try {
      // Create ProcessQueue entry for tracking
      await prisma.processQueue.upsert({
        where: { leadId: lead.id },
        create: { leadId: lead.id, status: "processing" },
        update: { status: "processing", startedAt: new Date(), attempts: { increment: 1 } },
      });

      await prisma.agentAction.create({
        data: { agentType: "WEB_SCRAPER", action: "ENRICHMENT", status: "RUNNING", leadId: lead.id },
      });

      const enrichment = await enrichLead({
        name: lead.name,
        company: lead.company || "Unknown",
        email: lead.email,
        title: lead.title || undefined,
        linkedin: lead.linkedin || undefined,
      }, organizationId);

      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiContextSummary: enrichment.contextSummary,
          aiSignals: JSON.stringify(enrichment.signals),
          aiProcessing: false,
          pipelineStage: "AI_QUALIFYING",
        },
      });

      // Update ProcessQueue to done
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "done", completedAt: new Date() },
      });

      await prisma.agentAction.update({
        where: { id: (await prisma.agentAction.findFirst({ where: { leadId: lead.id, agentType: "WEB_SCRAPER", status: "RUNNING" } }))!.id },
        data: { status: "COMPLETED", output: JSON.stringify(enrichment), completedAt: new Date() },
      });

      await prisma.event.create({
        data: { type: "LEAD_ENRICHED", title: `AI enriched ${lead.name}`, data: JSON.stringify(enrichment), leadId: lead.id },
      });

      results.push({ leadId: lead.id, name: lead.name, status: "enriched" });
    } catch (err) {
      const friendly = friendlyAiError(err);
      console.error(`[AgentRun] Failed to process lead:`, err instanceof Error ? err.message : err);
      // Update ProcessQueue to failed
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "failed", lastError: friendly },
      }).catch(() => {});
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: friendly });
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
      // Create ProcessQueue entry for tracking
      await prisma.processQueue.upsert({
        where: { leadId: lead.id },
        create: { leadId: lead.id, status: "processing" },
        update: { status: "processing", startedAt: new Date(), attempts: { increment: 1 } },
      });

      const scoring = await scoreIntent({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || undefined,
        signals: lead.aiSignals ? JSON.parse(lead.aiSignals) : [],
      }, organizationId);

      let newStage: PipelineStage = "AI_QUALIFYING";
      if (scoring.score >= 80) newStage = "HIGH_INTENT";

      await prisma.lead.update({
        where: { id: lead.id },
        data: { intentScore: scoring.score, pipelineStage: newStage },
      });

      // Update ProcessQueue to done
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "done", completedAt: new Date() },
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
    } catch (err) {
      const friendly = friendlyAiError(err);
      console.error(`[AgentRun] Failed to process lead:`, err instanceof Error ? err.message : err);
      // Update ProcessQueue to failed
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "failed", lastError: friendly },
      }).catch(() => {});
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: friendly });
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
      // Create ProcessQueue entry for tracking
      await prisma.processQueue.upsert({
        where: { leadId: lead.id },
        create: { leadId: lead.id, status: "processing" },
        update: { status: "processing", startedAt: new Date(), attempts: { increment: 1 } },
      });

      const draft = await draftOutreach({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || undefined,
        signals: lead.aiSignals ? JSON.parse(lead.aiSignals) : [],
      }, organizationId);

      await prisma.lead.update({
        where: { id: lead.id },
        data: { outreachSubject: draft.subject, outreachBody: draft.body, outreachConfidence: draft.confidence },
      });

      // Update ProcessQueue to done
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "done", completedAt: new Date() },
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
    } catch (err) {
      const friendly = friendlyAiError(err);
      console.error(`[AgentRun] Failed to process lead:`, err instanceof Error ? err.message : err);
      // Update ProcessQueue to failed
      await prisma.processQueue.update({
        where: { leadId: lead.id },
        data: { status: "failed", lastError: friendly },
      }).catch(() => {});
      results.push({ leadId: lead.id, name: lead.name, status: "failed", error: friendly });
    }
  }

  return { agent: "OUTREACH_DRAFTER", processed: results.length, results };
}
