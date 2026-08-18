import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertCronAuth } from '@/lib/cron-auth';
import { processWorkflowExecution, executeWorkflow } from '@/lib/workflow-engine';
import { monitorAllTwitterAccounts } from '@/lib/twitter-monitor';

// ── Process Workflows Cron ──────────────────────────────────────────────────
// Runs every 10 minutes. Three jobs, in one Vercel invocation:
//   1. Resume paused executions whose wait period has elapsed (resumeAt <= now)
//   2. Fire time_based workflow triggers (scheduled workflows)
//   3. Sweep Twitter monitoring for orgs that enabled it (sharded across ticks)
//
// Twitter monitoring is folded in here (rather than a separate cron) to avoid
// adding another Vercel invocation. It is sharded by org so each tick only
// handles ~1/N of enabled orgs — activating it for any number of users never
// turns a single run into a burst.
//
// POST /api/cron/process-workflows
// Headers: Authorization: Bearer <CRON_SECRET>

// Full Twitter sweep spread over this many 10-min ticks (~30 min per org).
const TWITTER_SHARDS = 3;

export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  const results = { resumed: 0, timeBased: 0, twitterProcessed: 0, errors: [] as string[] };

  // ── 1. Resume waiting executions ──────────────────────────────────────────
  try {
    const waitingExecutions = await prisma.workflowExecution.findMany({
      where: {
        status: 'waiting',
        resumeAt: { lte: new Date() },
      },
      take: 50, // Cap per invocation to stay under duration limit
    });

    for (const exec of waitingExecutions) {
      try {
        // Mark as running again before resuming
        await prisma.workflowExecution.update({
          where: { id: exec.id },
          data: {
            status: 'running',
            resumedAt: new Date(),
            resumeAt: null,
          },
        });
        // Resume from where it left off (currentStep already advanced)
        processWorkflowExecution(exec.id).catch((err) => {
          console.error(`[Cron] Resume execution ${exec.id} failed:`, err);
        });
        results.resumed++;
      } catch (err: any) {
        results.errors.push(`resume:${exec.id}:${err.message}`);
      }
    }
  } catch (err: any) {
    results.errors.push(`resume-query:${err.message}`);
  }

  // ── 2. Fire time-based workflows ─────────────────────────────────────────
  try {
    const timeBasedWorkflows = await prisma.workflow.findMany({
      where: {
        isActive: true,
        triggerType: 'time_based',
      },
    });

    for (const workflow of timeBasedWorkflows) {
      try {
        const config = workflow.triggerConfig
          ? JSON.parse(workflow.triggerConfig)
          : {};

        // Check if it's time to run based on schedule config
        if (!shouldRunTimeBased(config)) continue;

        // Find leads in this org that match the workflow filter
        const leads = await prisma.lead.findMany({
          where: {
            organizationId: workflow.organizationId,
            // Don't re-run on leads that already have an execution for this workflow
            NOT: {
              workflowExecutions: {
                some: {
                  workflowId: workflow.id,
                  status: { in: ['running', 'waiting', 'completed'] },
                },
              },
            },
          },
          take: 20, // Batch per workflow per cron run
        });

        for (const lead of leads) {
          await executeWorkflow(workflow.id, lead.id);
          results.timeBased++;
        }
      } catch (err: any) {
        results.errors.push(`time-based:${workflow.id}:${err.message}`);
      }
    }
  } catch (err: any) {
    results.errors.push(`time-based-query:${err.message}`);
  }

  // ── 3. Twitter monitoring (sharded across ticks) ─────────────────────────
  // Advance the shard each 10-min tick so the full org set is swept every
  // TWITTER_SHARDS ticks. Disabled orgs are a no-op (config lookup only).
  try {
    const tick = Math.floor(Date.now() / (10 * 60 * 1000));
    const summary = await monitorAllTwitterAccounts({
      shardCount: TWITTER_SHARDS,
      shardIndex: tick % TWITTER_SHARDS,
    });
    results.twitterProcessed = summary.processed;
  } catch (err: any) {
    results.errors.push(`twitter:${err.message}`);
  }

  return NextResponse.json({
    success: true,
    ...results,
  });
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function shouldRunTimeBased(config: any): boolean {
  // config.schedule: 'every_5_min' | 'every_hour' | 'every_day' | 'every_week'
  // config.lastRanAt: ISO timestamp of last execution (stored by caller)
  const schedule = config.schedule || 'every_day';
  const lastRan = config.lastRanAt ? new Date(config.lastRanAt) : null;
  const now = new Date();

  if (!lastRan) return true; // Never ran before

  const diffMs = now.getTime() - lastRan.getTime();
  const diffMin = diffMs / 60_000;

  switch (schedule) {
    case 'every_5_min': return diffMin >= 5;
    case 'every_hour': return diffMin >= 60;
    case 'every_day': return diffMin >= 1440;
    case 'every_week': return diffMin >= 10080;
    default: return diffMin >= 1440;
  }
}
