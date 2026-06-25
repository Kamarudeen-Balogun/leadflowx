import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { triggerAgentsForLead } from "@/app/api/agents/run/route";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, email, company, source, phone, title, linkedin, location, campaignId } = body;

  if (!name || !email) {
    return NextResponse.json({ error: "name and email are required" }, { status: 400 });
  }

  const existing = await prisma.lead.findUnique({ where: { email } });

  if (existing) {
    const isFullDuplicate =
      existing.name === name &&
      existing.company === (company || null) &&
      (existing.phone || null) === (phone || null);

    if (isFullDuplicate) {
      await prisma.duplicateLead.create({
        data: {
          name, email, phone, title, company, location, linkedin,
          source: source || "UNKNOWN",
          campaignId,
          rawData: JSON.stringify(body),
          matchedLeadId: existing.id,
        },
      });

      return NextResponse.json({
        status: "duplicate",
        message: "Lead already exists with matching details",
        matchedLeadId: existing.id,
      });
    }

    await prisma.lead.update({
      where: { id: existing.id },
      data: {
        source: source || existing.source,
        ...(title && { title }),
        ...(phone && { phone }),
        ...(linkedin && { linkedin }),
        ...(location && { location }),
        ...(campaignId && { campaignId }),
      },
    });

    return NextResponse.json({ status: "updated", leadId: existing.id });
  }

  let orgId: string | null = null;
  if (company) {
    const existingOrg = await prisma.organization.findFirst({ where: { name: company } });
    if (existingOrg) {
      orgId = existingOrg.id;
    } else {
      const org = await prisma.organization.create({
        data: { id: `org-${company.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`, name: company },
      });
      orgId = org.id;
    }
  }

  const lead = await prisma.lead.create({
    data: {
      name, email, phone, title, company, location, linkedin,
      source: source || "WEBHOOK",
      pipelineStage: "INBOUND",
      aiProcessing: true,
      organizationId: orgId,
      campaignId,
    },
  });

  await prisma.agentAction.create({
    data: { agentType: "WEB_SCRAPER", action: "ENRICHMENT_TRIGGERED", status: "PENDING", leadId: lead.id },
  });

  await prisma.event.create({
    data: { type: "WEBHOOK_RECEIVED", title: `New lead via webhook: ${name}`, data: JSON.stringify(body), leadId: lead.id },
  });

  // Auto-run agents if configured
  triggerAgentsForLead(lead.id).catch((err) =>
    console.error(`[Webhook] Auto-run trigger failed:`, err.message)
  );

  return NextResponse.json({ status: "created", leadId: lead.id }, { status: 201 });
}
