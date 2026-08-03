import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * GET /api/team/chat/unread   unread message count for the sidebar/team badge.
 * Counts messages in the caller's active org, from OTHER people, created after
 * the caller's lastReadAt cursor. Unique per member (each member has their own
 * cursor on their OrgMembership row).
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId: auth.userId, organizationId: auth.organizationId } },
    select: { lastReadAt: true },
  });

  const count = await prisma.chatMessage.count({
    where: {
      organizationId: auth.organizationId,
      senderId: { not: auth.userId },
      deletedAt: null,
      ...(membership?.lastReadAt ? { createdAt: { gt: membership.lastReadAt } } : {}),
    },
  });

  return NextResponse.json({ unread: count });
}
