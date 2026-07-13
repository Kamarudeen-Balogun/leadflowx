import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const lead = await prisma.lead.findFirst({
    where: { id, organizationId: auth.organizationId },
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
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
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
      const value = body[field];
      // Only update if value is provided and not empty string (for strings)
      if (value !== undefined && value !== "") {
        updateData[field] = value;
      } else if (value === null) {
        // Allow explicit null to clear a field
        updateData[field] = null;
      }
    }

    if (body.aiSignals) updateData.aiSignals = JSON.stringify(body.aiSignals);

    // Don't update if there's nothing to update
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(serializeLead(existing));
    }

    // Check for duplicate email before updating
    if (updateData.email && updateData.email !== existing.email) {
      const duplicate = await prisma.lead.findFirst({
        where: { email: updateData.email, id: { not: id } },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `A lead with the email "${updateData.email}" already exists.` },
          { status: 409 },
        );
      }
    }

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

    // Create notification if pipeline stage changed to WON or LOST
    if (updateData.pipelineStage && updateData.pipelineStage !== existing.pipelineStage) {
      if (updateData.pipelineStage === "WON") {
        await createNotification({
          type: "lead_won",
          title: "🎉 Lead Won!",
          message: `${lead.name} from ${lead.company || "Unknown Company"} has been marked as WON.`,
          leadId: id,
          organizationId: auth.organizationId,
        });
      } else if (updateData.pipelineStage === "LOST") {
        await createNotification({
          type: "lead_lost",
          title: "Lead Lost",
          message: `${lead.name} from ${lead.company || "Unknown Company"} has been marked as LOST.`,
          leadId: id,
          organizationId: auth.organizationId,
        });
      }
    }

    return NextResponse.json(serializeLead(lead));
  } catch (error: any) {
    console.error("Failed to update lead:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update lead" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  try {
    const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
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
