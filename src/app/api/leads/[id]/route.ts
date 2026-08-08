import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { triggerWorkflowsForStatusChange } from "@/lib/workflow-engine";
import { dispatchWebhookEvent } from "@/lib/outbound-webhooks";
import {
  sanitizeName,
  sanitizeEmail,
  sanitizePhone,
  sanitizeTitle,
  sanitizeLocation,
  sanitizeLinkedIn,
  sanitizeUrl,
  sanitizeSource,
  sanitizeIndustry,
  sanitizeCompanySize,
  sanitizeInterests,
  sanitizePlainText,
  sanitizeInteger,
} from "@/lib/sanitize";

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

    // Per-field sanitizers. Strategy (see the sanitize-plaintext-vs-string
    // memory): STORE CLEAN TEXT — strip tags / control chars / injection
    // vectors but do NOT HTML-entity-escape here. Escaping happens at each
    // sink (React on display, escapeHtml in the email path), so storing clean
    // text avoids double-encoding while still closing the stored-XSS hole that
    // previously let raw body values reach outbound email HTML.
    const stringSanitizers: Record<string, (v: string) => string> = {
      name: sanitizeName,
      email: sanitizeEmail,
      phone: sanitizePhone,
      title: sanitizeTitle,
      company: sanitizeName,
      location: sanitizeLocation,
      linkedin: sanitizeLinkedIn,
      source: sanitizeSource,
      industry: sanitizeIndustry,
      companySize: sanitizeCompanySize,
      interests: sanitizeInterests,
      companyWebsite: sanitizeUrl,
      // Free-text / long fields: plain-text clean (no entity-escaping).
      // NOTE: sanitizeBio/sanitizeNotes wrap sanitizeTextArea, which HTML-entity
      // escapes — using them here would double-encode against the email/React
      // sinks. Use sanitizePlainText to keep the store-clean-text invariant.
      bio: sanitizePlainText,
      notes: sanitizePlainText,
      aiContextSummary: sanitizePlainText,
      outreachSubject: sanitizePlainText,
      outreachBody: sanitizePlainText,
      revenue: sanitizePlainText,
    };
    const integerFields = new Set(["intentScore", "outreachConfidence"]);
    const passthroughFields = new Set(["aiProcessing"]); // boolean, no sanitize

    const updateData: any = {};

    for (const [field, sanitize] of Object.entries(stringSanitizers)) {
      const value = body[field];
      if (value === null) {
        updateData[field] = null;
      } else if (value !== undefined && value !== "") {
        const clean = sanitize(String(value));
        // pipelineStage handled separately below; only assign non-empty results
        if (clean !== "") updateData[field] = clean;
      }
    }

    // pipelineStage: enum-clean to uppercase A-Z/underscore (mirrors POST).
    if (body.pipelineStage !== undefined && body.pipelineStage !== null) {
      const stage = String(body.pipelineStage).toUpperCase().replace(/[^A-Z_]/g, "");
      if (stage) updateData.pipelineStage = stage;
    }

    for (const field of integerFields) {
      const value = body[field];
      if (value === null) {
        updateData[field] = null;
      } else if (value !== undefined && value !== "") {
        const n = sanitizeInteger(value);
        if (n !== null) updateData[field] = n;
      }
    }

    for (const field of passthroughFields) {
      if (body[field] !== undefined) updateData[field] = Boolean(body[field]);
    }

    if (body.aiSignals) updateData.aiSignals = JSON.stringify(body.aiSignals);

    // Don't update if there's nothing to update
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(serializeLead(existing));
    }

    // Check for duplicate email before updating
    if (updateData.email && updateData.email !== existing.email) {
      const duplicate = await prisma.lead.findFirst({
        // Scope to the caller's org: without it, this both leaks whether an
        // email exists in another org (409 vs success) and could spuriously
        // block a legitimate update because of a different tenant's data.
        where: { email: updateData.email, id: { not: id }, organizationId: auth.organizationId },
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
      triggerWorkflowsForStatusChange(id, auth.organizationId, existing.pipelineStage, updateData.pipelineStage).catch((err) =>
        console.error("[Leads] workflow status trigger failed:", err)
      );
      // Manual stage change only (not every AI re-score). Fire-and-forget.
      void dispatchWebhookEvent(auth.organizationId, "lead.stage_changed", {
        leadId: id,
        name: lead.name,
        email: lead.email,
        company: lead.company,
        fromStage: existing.pipelineStage,
        toStage: updateData.pipelineStage,
      });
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
