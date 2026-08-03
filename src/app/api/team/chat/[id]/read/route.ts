import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * POST /api/team/chat/[id]/read   mark this message as read by the caller
 * (idempotent upsert — safe to call repeatedly from the chat input's focus
 * handler or IntersectionObserver on scroll).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const msg = await prisma.chatMessage.findUnique({
    where: { id, organizationId: auth.organizationId },
    select: { id: true },
  });
  if (!msg) return NextResponse.json({ error: "Message not found." }, { status: 404 });

  await prisma.chatReceipt.upsert({
    where: { messageId_userId: { messageId: id, userId: auth.userId } },
    create: { messageId: id, userId: auth.userId, readAt: new Date() },
    update: {},
  });

  return NextResponse.json({ ok: true });
}
