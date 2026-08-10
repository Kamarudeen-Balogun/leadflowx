import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { INBOX_CATEGORY_SET } from "../route";

// PATCH /api/inbox/[id] — mark an inbound reply read/unread and/or set its
// category. DELETE /api/inbox/[id] — hard-delete the reply row.
//
// Both re-verify the reply belongs to the caller's org THROUGH the lead
// relation before touching it, so a member of another org can never read,
// mutate, or delete these rows.

async function ownedReply(id: string, organizationId: string) {
  return prisma.emailReply.findFirst({
    where: { id, lead: { organizationId } },
    select: { id: true },
  });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const owned = await ownedReply(id, auth.organizationId);
  if (!owned) return NextResponse.json({ error: "Message not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data: Record<string, unknown> = {};

  if (typeof body.read === "boolean") {
    data.readAt = body.read ? new Date() : null;
  }

  if (body.category !== undefined) {
    if (body.category === null || body.category === "") {
      data.category = null;
    } else if (typeof body.category === "string" && INBOX_CATEGORY_SET.has(body.category)) {
      data.category = body.category;
    } else {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const updated = await prisma.emailReply.update({
    where: { id },
    data,
    include: {
      lead: { select: { id: true, name: true, email: true, company: true, pipelineStage: true } },
    },
  });

  return NextResponse.json({ success: true, item: updated });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const owned = await ownedReply(id, auth.organizationId);
  if (!owned) return NextResponse.json({ error: "Message not found" }, { status: 404 });

  // Hard delete (per product decision — no soft-archive on the inbox).
  await prisma.emailReply.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
