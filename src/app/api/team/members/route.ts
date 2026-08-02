import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

/**
 * GET /api/team/members — list team members for the org
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const members = await prisma.user.findMany({
    where: { organizationId: auth.organizationId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      avatarUrl: true,
      lastLoginAt: true,
      createdAt: true,
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json(members);
}

/**
 * PATCH /api/team/members — update a member's role
 */
export async function PATCH(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (auth.userRole !== "owner") {
    return NextResponse.json({ error: "Only the owner can change roles" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { userId, role } = body;

  if (!userId || !["admin", "viewer"].includes(role)) {
    return NextResponse.json({ error: "Invalid userId or role" }, { status: 400 });
  }

  // Can't change own role
  if (userId === auth.userId) {
    return NextResponse.json({ error: "Cannot change your own role" }, { status: 400 });
  }

  // Ensure target is in the same org
  const target = await prisma.user.findFirst({
    where: { id: userId, organizationId: auth.organizationId },
  });
  if (!target) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  await prisma.user.update({ where: { id: userId }, data: { role } });

  await createNotification({
    organizationId: auth.organizationId,
    type: "team",
    title: "Role updated",
    message: `${target.name || target.email} is now ${role}.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Team] Failed to create role-change notification:", err));

  return NextResponse.json({ success: true });
}

/**
 * DELETE /api/team/members — remove a member from the org
 */
export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 });

  // Can't remove yourself
  if (userId === auth.userId) {
    return NextResponse.json({ error: "Cannot remove yourself" }, { status: 400 });
  }

  const target = await prisma.user.findFirst({
    where: { id: userId, organizationId: auth.organizationId },
  });
  if (!target) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Can't remove the owner
  if (target.role === "owner") {
    return NextResponse.json({ error: "Cannot remove the owner" }, { status: 403 });
  }

  // Delete the user (cascading will clean up relations)
  await prisma.user.delete({ where: { id: userId } });

  await createNotification({
    organizationId: auth.organizationId,
    type: "team",
    title: "Member removed",
    message: `${target.name || target.email} was removed from the team.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Team] Failed to create removal notification:", err));

  return NextResponse.json({ success: true });
}
