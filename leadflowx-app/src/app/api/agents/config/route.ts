import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { executeAgent } from "@/app/api/agents/run/route";

const AGENT_TYPES = ["WEB_SCRAPER", "INTENT_SCORER", "OUTREACH_DRAFTER"];

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const configs = await prisma.agentConfig.findMany({
    where: { organizationId: auth.organizationId },
  });

const result = AGENT_TYPES.map((type) => {
    const config = configs.find((c: any) => c.agentType === type);
    return {
      agentType: type,
      enabled: config?.enabled ?? false,
      autoRun: config?.autoRun ?? false,
      lastRunAt: config?.lastRunAt?.toISOString() ?? null,
      runCount: config?.runCount ?? 0,
    };
  });

  return NextResponse.json(result);
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { agentType, enabled, autoRun } = body;

  if (!agentType || !AGENT_TYPES.includes(agentType)) {
    return NextResponse.json({ error: "Invalid agentType" }, { status: 400 });
  }

  const config = await prisma.agentConfig.upsert({
    where: { agentType_organizationId: { agentType, organizationId: auth.organizationId } },
    create: { agentType, enabled: enabled ?? false, autoRun: autoRun ?? false, organizationId: auth.organizationId },
    update: {
      ...(enabled !== undefined && { enabled }),
      ...(autoRun !== undefined && { autoRun }),
    },
  });

  // When an agent is enabled, automatically trigger a run
  let autoRunResult = null;
  if (config.enabled) {
    try {
      console.log(`[AgentConfig] Agent ${agentType} enabled — triggering auto-run`);
      autoRunResult = await executeAgent(agentType, auth.organizationId);
      await prisma.agentConfig.update({
        where: { agentType_organizationId: { agentType, organizationId: auth.organizationId } },
        data: { lastRunAt: new Date(), runCount: { increment: 1 } },
      });
    } catch (err: any) {
      console.error(`[AgentConfig] Auto-run failed for ${agentType}:`, err.message);
      console.error(`[AgentConfig] Stack:`, err.stack);
      autoRunResult = { error: err.message };
    }
  }

  return NextResponse.json({
    agentType: config.agentType,
    enabled: config.enabled,
    autoRun: config.autoRun,
    lastRunAt: config.lastRunAt?.toISOString() ?? null,
    runCount: config.runCount,
    ...(autoRunResult && { autoRunResult }),
  });
}
