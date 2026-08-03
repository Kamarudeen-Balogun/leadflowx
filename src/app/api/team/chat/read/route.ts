import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * POST /api/team/chat/read   record WhatsApp-style read receipts.
 * Body: { messageIds: string[] } — the caller marks those messages as read
 * (one ChatReceipt per message, deduped). Also advances the coarse unread
 * cursor (lastReadAt) so the sidebar badge clears.
 *
 * We never create a receipt for the caller's own messages (you don't "read"
 * your own message) and only for messages in the caller's active org.
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.messageIds)
    ? body.messageIds.filter((x: unknown) => typeof x === "string").slice(0, 200)
    : [];

  if (ids.length) {
    // Only mark messages that exist in this org and aren't the caller's own.
    const msgs = await prisma.chatMessage.findMany({
      where: { id: { in: ids }, organizationId: auth.organizationId, senderId: { not: auth.userId } },
      select: { id: true },
    });
    if (msgs.length) {
      await prisma.chatReceipt.createMany({
        data: msgs.map((m) => ({ messageId: m.id, userId: auth.userId })),
        skipDuplicates: true,
      });
    }
  }

  await prisma.orgMembership
    .update({
      where: { userId_organizationId: { userId: auth.userId, organizationId: auth.organizationId } },
      data: { lastReadAt: new Date() },
    })
    .catch(() => {});

  return NextResponse.json({ ok: true });
}
