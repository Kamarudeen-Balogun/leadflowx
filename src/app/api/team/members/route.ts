import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { canManage, canAssignRole, assignableTitles, normalizeRole } from "@/lib/roles";
import { notifyMemberRemoved, notifyRoleChanged } from "@/lib/team-email";

/**
 * Team members are resolved through OrgMembership (multi-workspace), NOT through
 * User.organizationId — a user's home org stays their personal workspace while
 * they can join other orgs. Managing a member here only ever touches their
 * membership row for THIS org; it never deletes their account.
 */

/**
 * GET /api/team/members — list members of the active org.
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberships = await prisma.orgMembership.findMany({
    where: { organizationId: auth.organizationId },
    select: {
      role: true,
      title: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
          lastLoginAt: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const rank: Record<string, number> = { owner: 3, admin: 2, member: 1, viewer: 0 };
  const members = memberships
    .map((m) => ({
      id: m.user.id,
      email: m.user.email,
      name: m.user.name,
      role: m.role,
      title: m.title,
      avatarUrl: m.user.avatarUrl,
      lastLoginAt: m.user.lastLoginAt,
      createdAt: m.createdAt,
    }))
    .sort((a, b) => (rank[b.role] ?? 0) - (rank[a.role] ?? 0));

  return NextResponse.json(members);
}

/**
 * PATCH /api/team/members — update a member's role and/or office title within
 * this org. Enforces the role hierarchy: you may only act on someone strictly
 * below you, and only grant a role below your own.
 */
export async function PATCH(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { userId } = body;
  const nextRole: string | undefined = body.role;
  const nextTitle: string | undefined = body.title;

  if (!userId) {
    return NextResponse.json({ error: "Please choose a member to update." }, { status: 400 });
  }
  if (userId === auth.userId) {
    return NextResponse.json({ error: "You can't change your own role." }, { status: 400 });
  }

  // Load the target's membership in THIS org.
  const target = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId, organizationId: auth.organizationId } },
    select: { id: true, role: true, user: { select: { name: true, email: true } } },
  });
  if (!target) {
    return NextResponse.json({ error: "That person isn't a member of this workspace." }, { status: 404 });
  }

  // You can only manage someone strictly below you (and never an owner).
  if (!canManage(auth.userRole, target.role)) {
    return NextResponse.json(
      { error: "You don't have permission to change this member." },
      { status: 403 }
    );
  }

  const data: { role?: string; title?: string | null } = {};

  if (typeof nextRole === "string") {
    if (!canAssignRole(auth.userRole, nextRole)) {
      return NextResponse.json(
        { error: "You can only assign roles below your own." },
        { status: 403 }
      );
    }
    data.role = normalizeRole(nextRole);
  }

  if (typeof nextTitle === "string") {
    const trimmed = nextTitle.trim().slice(0, 40);
    // Title must be one the actor is allowed to grant (tier-gated), or empty.
    if (trimmed && !assignableTitles(auth.userRole).includes(trimmed)) {
      return NextResponse.json({ error: "That title isn't available to assign." }, { status: 400 });
    }
    data.title = trimmed || null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  await prisma.orgMembership.update({ where: { id: target.id }, data });

  const who = target.user.name || target.user.email;
  if (data.role) {
    await createNotification({
      organizationId: auth.organizationId,
      type: "team",
      title: "Role updated",
      message: `${auth.userName || "An admin"} changed ${who} to ${data.role}.`,
      sendTelegram: false,
    }).catch((err) => console.error("[Team] role-change notification failed:", err));

    notifyRoleChanged({
      email: target.user.email,
      name: target.user.name,
      orgName: auth.organizationName,
      newRole: data.role,
      actorName: auth.userName || auth.userEmail,
    }).catch((err) => console.error("[Team] role-change email failed:", err));
  }

  return NextResponse.json({ success: true });
}

/**
 * DELETE /api/team/members?userId= — remove a member from THIS org.
 * Deletes only the OrgMembership row (the person keeps their account and their
 * personal workspace). Enforces the same hierarchy as PATCH.
 */
export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "Please choose a member to remove." }, { status: 400 });

  if (userId === auth.userId) {
    return NextResponse.json(
      { error: "You can't remove yourself. Use \"Leave workspace\" instead." },
      { status: 400 }
    );
  }

  const target = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId, organizationId: auth.organizationId } },
    select: {
      id: true,
      role: true,
      user: {
        select: { id: true, name: true, email: true, organizationId: true, activeOrganizationId: true },
      },
    },
  });
  if (!target) {
    return NextResponse.json({ error: "That person isn't a member of this workspace." }, { status: 404 });
  }

  if (target.role === "owner") {
    return NextResponse.json({ error: "The owner can't be removed. Transfer ownership first." }, { status: 403 });
  }
  if (!canManage(auth.userRole, target.role)) {
    return NextResponse.json(
      { error: "You don't have permission to remove this member." },
      { status: 403 }
    );
  }

  // Remove only the membership. If this org was their active workspace, bounce
  // their active org back to their personal/home org so they don't get stranded.
  const resetActive = target.user.activeOrganizationId === auth.organizationId;
  await prisma.$transaction([
    prisma.orgMembership.delete({ where: { id: target.id } }),
    ...(resetActive
      ? [
          prisma.user.update({
            where: { id: target.user.id },
            data: { activeOrganizationId: target.user.organizationId },
          }),
        ]
      : []),
  ]);

  const who = target.user.name || target.user.email;
  await createNotification({
    organizationId: auth.organizationId,
    type: "team",
    title: "Member removed",
    message: `${who} was removed from the team by ${auth.userName || auth.userEmail}.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Team] removal notification failed:", err));

  notifyMemberRemoved({
    email: target.user.email,
    name: target.user.name,
    orgName: auth.organizationName,
    actorName: auth.userName || auth.userEmail,
  }).catch((err) => console.error("[Team] removal email failed:", err));

  return NextResponse.json({ success: true });
}
