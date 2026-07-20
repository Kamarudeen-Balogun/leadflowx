import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// PATCH /api/meetings/[id] — update status (e.g. cancel/complete). Owner only.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, organizationId: auth.organizationId, userId: auth.userId },
  });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const status = String(body.status || "");
  const allowed = ["confirmed", "cancelled", "completed"];
  if (!allowed.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.meeting.update({
    where: { id: meeting.id },
    data: { status, cancelledAt: status === "cancelled" ? new Date() : null },
  });
  return NextResponse.json({ meeting: updated });
}

// DELETE /api/meetings/[id] — hard delete. Owner only.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, organizationId: auth.organizationId, userId: auth.userId },
    select: { id: true },
  });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });

  await prisma.meeting.delete({ where: { id: meeting.id } });
  return NextResponse.json({ success: true });
}
