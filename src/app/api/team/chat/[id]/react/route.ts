import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * POST /api/team/chat/[id]/react  toggle an emoji reaction for the caller.
 * Body: { emoji: string }. Sending the same emoji again removes it.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const emoji: string = typeof body.emoji === "string" ? body.emoji.trim().slice(0, 16) : "";
  if (!emoji) return NextResponse.json({ error: "No emoji provided." }, { status: 400 });

  // Confirm the message belongs to the caller's active org.
  const msg = await prisma.chatMessage.findUnique({
    where: { id, organizationId: auth.organizationId },
    select: { id: true, deletedAt: true },
  });
  if (!msg || msg.deletedAt) return NextResponse.json({ error: "Message not found." }, { status: 404 });

  const existing = await prisma.chatReaction.findUnique({
    where: { messageId_userId_emoji: { messageId: id, userId: auth.userId, emoji } },
    select: { id: true },
  });

  let reacted: boolean;
  if (existing) {
    await prisma.chatReaction.delete({ where: { id: existing.id } });
    reacted = false;
  } else {
    await prisma.chatReaction.create({ data: { messageId: id, userId: auth.userId, emoji } });
    reacted = true;
  }

  return NextResponse.json({ ok: true, reacted, emoji });
}
