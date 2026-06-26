import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      organization: true,
      events: { orderBy: { createdAt: "desc" }, take: 10 },
      agentActions: { orderBy: { startedAt: "desc" }, take: 5 },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  return NextResponse.json(serializeLead(lead));
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const updateData: any = {};
  const allowedFields = [
    "name", "email", "phone", "title", "company", "location",
    "linkedin", "source", "pipelineStage", "intentScore",
    "aiContextSummary", "outreachSubject", "outreachBody",
    "outreachConfidence", "aiProcessing", "companySize",
    "revenue", "industry", "bio", "notes", "interests",
    "companyWebsite",
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) updateData[field] = body[field];
  }

  if (body.aiSignals) updateData.aiSignals = JSON.stringify(body.aiSignals);

  const lead = await prisma.lead.update({
    where: { id },
    data: updateData,
    include: { organization: true },
  });

  await prisma.event.create({
    data: {
      type: "LEAD_UPDATED",
      title: `Lead updated: ${lead.name}`,
      data: JSON.stringify(body),
      leadId: id,
    },
  });

  return NextResponse.json(serializeLead(lead));
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Delete email sequences first (cascades to sequence_emails)
    await prisma.emailSequence.deleteMany({ where: { leadId: id } });

    // Delete the lead (cascades to events and agent_actions via onDelete: Cascade)
    await prisma.lead.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete lead:", error);
    return NextResponse.json({ error: "Failed to delete lead" }, { status: 500 });
  }
}

function serializeLead(lead: any) {
  return {
    ...lead,
    aiSignals: safeJsonParse(lead.aiSignals, []),
    techStack: lead.organization?.techStack
      ? safeJsonParse(lead.organization.techStack, [])
      : [],
  };
}

function safeJsonParse(str: string | null | undefined, fallback: any) {
  if (!str) return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}
