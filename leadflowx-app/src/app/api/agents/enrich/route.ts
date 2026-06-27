import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { enrichLead } from "@/lib/ai-agent";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { leadId, name, company, email, title, linkedin, companyWebsite } = body;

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
    const result = await enrichLead(leadData);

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
  } catch (error: any) {
    await prisma.agentAction.update({
      where: { id: actionId },
      data: {
        status: "FAILED",
        output: JSON.stringify({ error: error.message }),
        completedAt: new Date(),
      },
    });

    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
