import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const { outcome, earnings } = body;

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const stage = outcome === "won" ? "CLOSED_WON" : "CLOSED_LOST";

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      pipelineStage: stage,
      earnings: outcome === "won" ? (earnings || 0) : null,
      closedAt: new Date(),
    },
  });

  await prisma.event.create({
    data: {
      type: outcome === "won" ? "LEAD_WON" : "LEAD_LOST",
      title: outcome === "won"
        ? `Lead closed as WON: ${lead.name} ($${earnings || 0})`
        : `Lead closed as LOST: ${lead.name}`,
      data: JSON.stringify({ outcome, earnings }),
      leadId: id,
    },
  });

  return NextResponse.json({ status: stage, leadId: id, earnings: updated.earnings });
}
