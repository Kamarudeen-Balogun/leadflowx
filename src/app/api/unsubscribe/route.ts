import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { sanitizeEmail, sanitizePlainText } from "@/lib/sanitize";

// Handle unsubscribe requests (POST — API call)
export async function POST(request: NextRequest) {
  const body = await request.json();
  const email = sanitizeEmail(String(body.email || ""));
  const leadId = body.leadId ? String(body.leadId) : null;
  const reason = body.reason ? sanitizePlainText(String(body.reason)).slice(0, 500) : null;

  if (!email) return NextResponse.json({ error: "A valid email is required" }, { status: 400 });

  const result = await processUnsubscribe(email, leadId, reason);
  return NextResponse.json(result);
}

async function processUnsubscribe(email: string, leadId?: string | null, reason?: string | null) {
  const existing = await prisma.unsubscribe.findFirst({ where: { email } });
  if (existing) {
    return { status: "already_unsubscribed", email };
  }

  const resolvedLeadId = leadId || null;

  let affectedLeadId = resolvedLeadId;
  let affectedLeadName: string | null = null;
  let orgId: string | null = null;

  if (resolvedLeadId) {
    const lead = await prisma.lead.findUnique({ where: { id: resolvedLeadId } });
    if (lead) {
      affectedLeadName = lead.name;
      orgId = lead.organizationId;
      await prisma.lead.update({
        where: { id: resolvedLeadId },
        data: { unsubscribed: true, unsubscribedAt: new Date() },
      });
    }

    await prisma.emailSequence.updateMany({
      where: { leadId: resolvedLeadId, status: "active" },
      data: { status: "cancelled" },
    });

    await prisma.sequenceEmail.updateMany({
      where: {
        sequence: { leadId: resolvedLeadId },
        status: { in: ["draft", "ready", "scheduled"] },
      },
      data: { status: "cancelled" },
    });
  }

  const leadWithEmail = await prisma.lead.findFirst({ where: { email } });
  if (leadWithEmail) {
    orgId = orgId || leadWithEmail.organizationId;
    if (!leadWithEmail.unsubscribed) {
      affectedLeadId = affectedLeadId || leadWithEmail.id;
      affectedLeadName = affectedLeadName || leadWithEmail.name;

      await prisma.lead.update({
        where: { id: leadWithEmail.id },
        data: { unsubscribed: true, unsubscribedAt: new Date() },
      });

      await prisma.emailSequence.updateMany({
        where: { leadId: leadWithEmail.id, status: "active" },
        data: { status: "cancelled" },
      });

      await prisma.sequenceEmail.updateMany({
        where: {
          sequence: { leadId: leadWithEmail.id },
          status: { in: ["draft", "ready", "scheduled"] },
        },
        data: { status: "cancelled" },
      });
    }
  }

  // Record the unsubscribe, pinning it to the resolved org when known.
  await prisma.unsubscribe.create({
    data: {
      email,
      leadId: resolvedLeadId,
      reason: reason || null,
      organizationId: orgId,
    },
  });

  // Create dashboard notification (only if we have a known org)
  if (orgId) {
    await createNotification({
      type: "unsubscribe",
      title: "Lead Unsubscribed",
      message: `${affectedLeadName || email} has unsubscribed from all emails. Review and delete lead if needed.`,
      leadId: affectedLeadId,
      organizationId: orgId,
      data: { email, reason: reason || null },
    });
  }

  return {
    status: "unsubscribed",
    email,
    message: "All automated emails have been stopped for this address",
  };
}

// GET handles two cases:
//  - `?email=` present: a recipient clicking the unsubscribe link (PUBLIC).
//  - no params: the admin dashboard listing this org's unsubscribes (AUTH +
//    org-scoped). The list was previously public and returned every org's
//    contact PII — that hole is closed here.
export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email");

  // If email param present, process unsubscribe (link clicked in email).
  if (email) {
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    const leadId = request.nextUrl.searchParams.get("leadId");
    const result = await processUnsubscribe(cleanEmail, leadId);
    return NextResponse.json(result);
  }

  // Otherwise list unsubscribes — authenticated, scoped to the caller's org.
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const unsubscribes = await prisma.unsubscribe.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { unsubscribedAt: "desc" },
    take: 500,
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          company: true,
        },
      },
    },
  });

  return NextResponse.json(unsubscribes);
}

// Check if email is unsubscribed
export async function HEAD(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email");
  if (!email) return new NextResponse(null, { status: 400 });

  const unsubscribed = await prisma.unsubscribe.findFirst({ where: { email } });
  return new NextResponse(null, { status: unsubscribed ? 200 : 404 });
}
