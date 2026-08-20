import { prisma } from "./prisma";
import { enrichLead, scoreIntent, draftOutreach } from "./ai-agent";
import { friendlyAiError } from "./ai/errors";
import { createNotification } from "./notifications";
import { getCachedSettings } from "./settings-cache";

const MAX_CONCURRENT = 1; // Single-threaded to avoid Modal queue buildup
const MAX_ATTEMPTS = 2;

let processing = false;

export async function enqueueLead(leadId: string, priority = 0) {
  const existing = await prisma.processQueue.findUnique({ where: { leadId } });
  if (existing) {
    // Allow re-enqueuing leads that were previously processed (done)
    // This is important for leads that were deleted and re-added, or need re-processing
    if (existing.status === "processing") return existing;
    
    // Reset status to pending for done/failed entries to allow re-processing
    await prisma.processQueue.update({
      where: { id: existing.id },
      data: { 
        status: "pending", 
        priority: Math.max(existing.priority, priority),
        attempts: 0,
        lastError: null,
        completedAt: null,
        startedAt: null,
      },
    });
    return existing;
  }

  return prisma.processQueue.create({
    data: { leadId, priority },
  });
}

export async function getQueueStatus(organizationId?: string) {
  const orgFilter = organizationId ? { lead: { organizationId } } : {};
  const [pending, processingCount, done, failed] = await Promise.all([
    prisma.processQueue.count({ where: { status: "pending", ...orgFilter } }),
    prisma.processQueue.count({ where: { status: "processing", ...orgFilter } }),
    prisma.processQueue.count({ where: { status: "done", ...orgFilter } }),
    prisma.processQueue.count({ where: { status: "failed", ...orgFilter } }),
  ]);

  const recent = await prisma.processQueue.findMany({
    where: { status: { in: ["processing", "pending", "failed"] }, ...orgFilter },
    orderBy: { priority: "desc" },
    take: 10,
    include: {
      lead: { select: { id: true, name: true, company: true, email: true, pipelineStage: true, intentScore: true } },
    },
  });

  return { pending, processing: processingCount, done, failed, recent };
}

export async function processQueue(organizationId?: string) {
  if (processing) {
    return { skipped: true, reason: "already processing" };
  }
  processing = true;

  const results = { processed: 0, succeeded: 0, failed: 0 };
  const orgFilter = organizationId ? { lead: { organizationId } } : {};

  try {
    while (true) {
      const batch = await prisma.processQueue.findMany({
        where: { status: "pending", ...orgFilter },
        orderBy: [{ priority: "desc" }, { enqueuedAt: "asc" }],
        take: MAX_CONCURRENT,
      });

      if (batch.length === 0) break;

const promises = batch.map((item: any) => processOne(item).then((r) => {
        if (r.success) results.succeeded++;
        else results.failed++;
        results.processed++;
      }));

      await Promise.allSettled(promises);
    }
  } finally {
    processing = false;
  }

  return results;
}

async function processOne(queueItem: { id: string; leadId: string; attempts: number }) {
  await prisma.processQueue.update({
    where: { id: queueItem.id },
    data: { status: "processing", startedAt: new Date(), attempts: queueItem.attempts + 1 },
  });

  const lead = await prisma.lead.findUnique({ where: { id: queueItem.leadId } });
  if (!lead || lead.unsubscribed) {
    await prisma.processQueue.update({
      where: { id: queueItem.id },
      data: { status: "done", completedAt: new Date() },
    });
    return { success: true };
  }

  try {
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
      companyWebsite: lead.companyWebsite || undefined,
      interests: lead.interests || undefined,
      phone: lead.phone || undefined,
      location: lead.location || undefined,
    };

    // Step 1: Enrich
    if (!lead.aiContextSummary) {
      const enriched = await enrichLead(leadInput, lead.organizationId);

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
      lead.aiContextSummary = enriched.contextSummary;
      lead.aiSignals = JSON.stringify(enriched.signals);

      // Update AgentAction status to COMPLETED
      await prisma.agentAction.updateMany({
        where: { leadId: lead.id, agentType: "WEB_SCRAPER", status: "RUNNING" },
        data: { status: "COMPLETED", completedAt: new Date(), output: JSON.stringify({ contextSummary: enriched.contextSummary, signals: enriched.signals }) },
      });

      await createNotification({
        type: "lead_enriched",
        title: "Lead Enriched",
        message: `${lead.name} (${lead.company}) has been enriched with AI research data.`,
        leadId: lead.id,
        organizationId: lead.organizationId,
      });
    }

    // Step 2: Score
    if (lead.intentScore === 0) {
      const signals = typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : [];
      const scored = await scoreIntent({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || "",
        signals,
        researchData: lead.aiResearchData || "",
        bio: lead.bio || undefined,
        industry: lead.industry || undefined,
        companySize: lead.companySize || undefined,
      }, lead.organizationId);

      let newStage = lead.pipelineStage;
      if (scored.score >= 80) newStage = "HIGH_INTENT";
      else if (scored.score >= 50) newStage = "AI_QUALIFYING";
      else newStage = "INBOUND";

      await prisma.lead.update({
        where: { id: lead.id },
        data: { intentScore: scored.score, pipelineStage: newStage },
      });
      lead.intentScore = scored.score;
      lead.pipelineStage = newStage;

      // Update AgentAction status for INTENT_SCORER
      await prisma.agentAction.updateMany({
        where: { leadId: lead.id, agentType: "INTENT_SCORER", status: "RUNNING" },
        data: { status: "COMPLETED", completedAt: new Date(), output: JSON.stringify({ score: scored.score, reasoning: scored.reasoning }) },
      });

      const scoreLabel = scored.score >= 80 ? "High" : scored.score >= 50 ? "Warm" : "Low";
      await createNotification({
        type: scored.score >= 80 ? "high_intent" : "lead_scored",
        title: scored.score >= 80 ? "High Intent Lead Detected" : "Lead Scored",
        message: `${lead.name} (${lead.company}) scored ${scoreLabel} — ${scored.score}/100.`,
        leadId: lead.id,
        organizationId: lead.organizationId,
      });
    }

    // Step 3: Draft (if high intent)
    if (lead.intentScore >= 80 && !lead.outreachSubject) {
      // Fetch sender info from cached settings
      const settingsMap = await getCachedSettings(lead.organizationId);

      const signals = typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : [];
      const drafted = await draftOutreach({
        name: lead.name,
        company: lead.company || "Unknown",
        title: lead.title || undefined,
        contextSummary: lead.aiContextSummary || "",
        signals,
        researchData: lead.aiResearchData || "",
        bio: lead.bio || undefined,
        interests: lead.interests || undefined,
        industry: lead.industry || undefined,
        senderName: settingsMap.senderName,
        senderTitle: settingsMap.senderTitle,
        senderCompany: settingsMap.senderCompany,
      }, lead.organizationId);

      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          outreachSubject: drafted.subject,
          outreachBody: drafted.body,
          outreachConfidence: drafted.confidence,
        },
      });

      // Update AgentAction status for OUTREACH_DRAFTER
      await prisma.agentAction.updateMany({
        where: { leadId: lead.id, agentType: "OUTREACH_DRAFTER", status: "RUNNING" },
        data: { status: "COMPLETED", completedAt: new Date(), output: JSON.stringify({ subject: drafted.subject, confidence: drafted.confidence }) },
      });

      await createNotification({
        type: "draft_ready",
        title: "Outreach Draft Ready",
        message: `AI drafted an outreach email for ${lead.name} (${lead.company}). Ready for review.`,
        leadId: lead.id,
        organizationId: lead.organizationId,
      });
    }

    await prisma.processQueue.update({
      where: { id: queueItem.id },
      data: { status: "done", completedAt: new Date() },
    });

    return { success: true };
  } catch (error) {
    // Log the raw provider detail server-side only; everything persisted or shown
    // to the user (queue lastError, agent output, notification) uses the friendly,
    // classified message so raw provider JSON never surfaces as "code" in the UI.
    const raw = error instanceof Error ? error.message : String(error);
    const friendly = friendlyAiError(error);
    console.error(`[Queue] ✗ Error processing ${queueItem.leadId}:`, raw);
    const attempts = queueItem.attempts + 1;
    const isFinal = attempts >= MAX_ATTEMPTS;

    await prisma.processQueue.update({
      where: { id: queueItem.id },
      data: {
        status: isFinal ? "failed" : "pending",
        lastError: friendly,
        ...(isFinal && { completedAt: new Date() }),
      },
    });

    // Notify on final failure
    if (isFinal) {
      const lead = await prisma.lead.findUnique({ where: { id: queueItem.leadId } });
      if (lead) {
        // Mark all running AgentActions as failed
        await prisma.agentAction.updateMany({
          where: { leadId: lead.id, status: "RUNNING" },
          data: { status: "FAILED", completedAt: new Date(), output: JSON.stringify({ error: friendly }) },
        });

        await createNotification({
          type: "error",
          title: "Lead Processing Failed",
          message: `${lead.name} (${lead.company}) failed after ${MAX_ATTEMPTS} attempts: ${friendly}`,
          leadId: lead.id,
          organizationId: lead.organizationId,
          data: { error: friendly },
        });
      }
    }

    return { success: false, error: friendly };
  }
}

export async function retryFailed(organizationId?: string): Promise<{ retried: number }> {
  const orgFilter = organizationId ? { lead: { organizationId } } : {};

  const failed = await prisma.processQueue.findMany({
    where: { status: "failed", ...orgFilter },
  });

  if (failed.length === 0) return { retried: 0 };

await prisma.processQueue.updateMany({
    where: { id: { in: failed.map((f: any) => f.id) } },
    data: { status: "pending", attempts: 0, lastError: null, completedAt: null, startedAt: null },
  });

  return { retried: failed.length };
}

export async function getAutoProcess(): Promise<boolean> {
  const setting = await prisma.appSettings.findFirst({ where: { key: "auto_process" } });
  return setting?.value === "true";
}

export async function setAutoProcess(enabled: boolean) {
  const existing = await prisma.appSettings.findFirst({ where: { key: "auto_process" } });
  if (existing) {
    await prisma.appSettings.update({
      where: { id: existing.id },
      data: { value: enabled ? "true" : "false" },
    });
  } else {
    await prisma.appSettings.create({
      data: { key: "auto_process", value: enabled ? "true" : "false" },
    });
  }
  return enabled;
}
