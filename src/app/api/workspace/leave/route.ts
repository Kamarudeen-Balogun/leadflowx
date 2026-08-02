import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

/**
 * POST /api/workspace/leave — leave a company workspace the user joined.
 * Body: { organizationId? } (defaults to the currently active workspace).
 *
 * Rules:
 *  - You cannot leave your own home/personal workspace (it's your account's root).
 *  - An owner cannot leave without transferring ownership first (would orphan
 *    the org's billing/admin).
 * On success the membership row is deleted and, if that org was active, the
 * active workspace falls back to the user's home org.
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const organizationId = String(body.organizationId || auth.organizationId || "");
  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
  }

  // Never leave your personal/home org — that's the account's root workspace.
  if (organizationId === auth.homeOrganizationId) {
    return NextResponse.json(
      { error: "You can't leave your personal workspace." },
      { status: 400 }
    );
  }

  const membership = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId: auth.userId, organizationId } },
    select: { id: true, role: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "You are not a member of that workspace." }, { status: 404 });
  }

  // Owners must hand off ownership before leaving.
  if (membership.role === "owner") {
    return NextResponse.json(
      { error: "Transfer ownership before leaving this workspace." },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    prisma.orgMembership.delete({ where: { id: membership.id } }),
    // If they were actively viewing the org they're leaving, bounce them home.
    ...(auth.organizationId === organizationId
      ? [
          prisma.user.update({
            where: { id: auth.userId },
            data: { activeOrganizationId: auth.homeOrganizationId },
          }),
        ]
      : []),
  ]);

  // Let the org know a member left (non-fatal).
  await createNotification({
    organizationId,
    type: "team",
    title: "Member left",
    message: `${auth.userName || auth.userEmail} left the workspace.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Workspace] Failed to create leave notification:", err));

  return NextResponse.json({ success: true, activeOrganizationId: auth.homeOrganizationId });
}
