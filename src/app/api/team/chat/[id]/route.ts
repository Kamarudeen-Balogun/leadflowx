import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { deleteObject, presignDownload } from "@/lib/r2";

/**
 * PATCH  /api/team/chat/[id]   edit message body (owner only, ≤5 min window)
 * DELETE /api/team/chat/[id]   soft-delete (owner or admin, cleans attachment key)
 */

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const msg = await prisma.chatMessage.findUnique({
    where: { id, organizationId: auth.organizationId },
    select: { senderId: true, createdAt: true, deletedAt: true },
  });
  if (!msg) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  if (msg.deletedAt) return NextResponse.json({ error: "This message has been deleted." }, { status: 400 });
  if (msg.senderId !== auth.userId) {
    return NextResponse.json({ error: "You can only edit your own messages." }, { status: 403 });
  }
  // Editing window: 5 minutes from creation.
  if (Date.now() - msg.createdAt.getTime() > 5 * 60 * 1000) {
    return NextResponse.json({ error: "You can only edit messages for 5 minutes after sending." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const text: string = typeof body.body === "string" ? body.body.trim().slice(0, 4000) : "";
  if (!text) return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });

  await prisma.chatMessage.update({ where: { id }, data: { body: text, editedAt: new Date() } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const msg = await prisma.chatMessage.findUnique({
    where: { id, organizationId: auth.organizationId },
    select: { senderId: true, attachmentUrl: true, deletedAt: true },
  });
  if (!msg) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  if (msg.deletedAt) return NextResponse.json({ error: "This message has already been deleted." }, { status: 400 });
  if (msg.senderId !== auth.userId && !["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "You can only delete your own messages." }, { status: 403 });
  }

  // Soft-delete + clean up the object storage attachment (best-effort).
  await prisma.chatMessage.update({ where: { id }, data: { deletedAt: new Date() } });
  deleteObject(msg.attachmentUrl);

  return NextResponse.json({ ok: true });
}
