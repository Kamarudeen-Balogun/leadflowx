import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { draftOutreach } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      agentType: "OUTREACH_DRAFTER",
      action: "OUTREACH_DRAFT",
      status: "RUNNING",
      input: JSON.stringify(leadData),
      leadId: lead?.id || "pending",
    },
  });

  try {
    const result = await draftOutreach(leadData, auth.organizationId);

    if (lead) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          outreachSubject: result.subject,
          outreachBody: result.body,
          outreachConfidence: result.confidence,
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
          type: "OUTREACH_DRAFTED",
          title: `Outreach drafted for ${lead.name} (${result.confidence}% confidence)`,
          data: JSON.stringify(result),
          leadId: lead.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      leadId: lead?.id,
      subject: result.subject,
      body: result.body,
      confidence: result.confidence,
    });
  } catch (error) {
    console.error("[agents/draft] failed:", error instanceof Error ? error.message : error);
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
