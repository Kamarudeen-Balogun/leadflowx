import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

function serializeLead(lead: any) {
  return {
    ...lead,
    aiSignals: typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : lead.aiSignals,
    allSources: typeof lead.allSources === "string" ? JSON.parse(lead.allSources) : lead.allSources,
  };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage");
  const search = searchParams.get("search");
  const limit = parseInt(searchParams.get("limit") || "50");

  const where: any = { organizationId: auth.organizationId };

  if (stage) where.pipelineStage = stage.toUpperCase();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
    ];
  }

  const leads = await prisma.lead.findMany({
    where,
    take: limit,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(leads.map(serializeLead));
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();

  const lead = await prisma.lead.create({
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      title: body.title,
      company: body.company,
      location: body.location,
      linkedin: body.linkedin,
      source: body.source || "WEB_FORM",
      pipelineStage: body.pipelineStage || "INBOUND",
      organizationId: auth.organizationId,
    },
  });

  await prisma.event.create({
    data: {
      type: "LEAD_CREATED",
      title: `New lead created: ${lead.name}`,
      leadId: lead.id,
    },
  });

  return NextResponse.json(serializeLead(lead), { status: 201 });
}
