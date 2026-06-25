import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const body = await request.json();

  const { name, email, company, source, phone, title, linkedin, location } = body;

  if (!name || !email) {
    return NextResponse.json(
      { error: "name and email are required" },
      { status: 400 }
    );
  }

  const existing = await prisma.lead.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "Lead with this email already exists", leadId: existing.id },
      { status: 409 }
    );
  }

  let orgId: string | null = null;
  if (company) {
    const org = await prisma.organization.upsert({
      where: { id: `temp-${company.toLowerCase().replace(/\s+/g, "-")}` },
      create: { id: `temp-${company.toLowerCase().replace(/\s+/g, "-")}`, name: company },
      update: {},
    });
    orgId = org.id;
  }

  const lead = await prisma.lead.create({
    data: {
      name,
      email,
      phone,
      title,
      company,
      location,
      linkedin,
      source: source || "webhook",
      pipelineStage: "INBOUND",
      aiProcessing: true,
      organizationId: orgId,
    },
  });

  await prisma.agentAction.create({
    data: {
      agentType: "WEB_SCRAPER",
      action: "ENRICHMENT_TRIGGERED",
      status: "PENDING",
      leadId: lead.id,
    },
  });

  await prisma.event.create({
    data: {
      type: "WEBHOOK_RECEIVED",
      title: `New lead via webhook: ${name}`,
      data: JSON.stringify(body),
      leadId: lead.id,
    },
  });

  return NextResponse.json({ leadId: lead.id, status: "enrichment_triggered" }, { status: 201 });
}
