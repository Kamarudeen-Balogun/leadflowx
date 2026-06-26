import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerAgentsForLead } from "@/app/api/agents/run/route";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const stage = searchParams.get("stage");
  const search = searchParams.get("search");
  const limit = parseInt(searchParams.get("limit") || "50");

  const where: any = {};

  if (stage) {
    where.pipelineStage = stage.toUpperCase();
  }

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
    include: { organization: true },
  });

  return NextResponse.json(leads.map(serializeLead));
}

export async function POST(request: NextRequest) {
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
      source: body.source || "website",
      pipelineStage: body.pipelineStage || "INBOUND",
    },
  });

  await prisma.event.create({
    data: {
      type: "LEAD_CREATED",
      title: `New lead created: ${lead.name}`,
      leadId: lead.id,
    },
  });

  // Auto-run agents if configured
  triggerAgentsForLead(lead.id).catch((err) =>
    console.error(`[Leads] Auto-run trigger failed:`, err.message)
  );

  return NextResponse.json(serializeLead(lead), { status: 201 });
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
