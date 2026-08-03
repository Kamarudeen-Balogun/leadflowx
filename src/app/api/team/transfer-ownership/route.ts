import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import {
  notifyOwnershipReceived,
  notifyOwnershipTransferred,
  notifyAdminsOfActivity,
} from "@/lib/team-email";

/**
 * POST /api/team/transfer-ownership — hand ownership of the ACTIVE org to
 * another member. Only the current owner may do this. The new owner takes the
 * "owner" role; the old owner drops to "admin" (they never lose access). This
 * is the one action that targets another owner, so it bypasses canManage()'s
 * "never manage an owner" guard — handled as a first-class, explicit swap in a
 * single transaction.
 *
 * Body: { userId }  (the member to receive ownership)
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Only the current owner may transfer ownership.
  if (auth.userRole !== "owner") {
    return NextResponse.json({ error: "Only the workspace owner can transfer ownership." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  if (!targetUserId) {
    return NextResponse.json({ error: "Please choose who should receive ownership." }, { status: 400 });
  }

  // Transferring to yourself is a no-op.
  if (targetUserId === auth.userId) {
    return NextResponse.json({ error: "You're already the owner of this workspace." }, { status: 400 });
  }

  const target = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId: targetUserId, organizationId: auth.organizationId } },
    select: {
      id: true,
      role: true,
      user: { select: { id: true, name: true, email: true, activeOrganizationId: true } },
    },
  });
  if (!target) {
    return NextResponse.json({ error: "That person isn't a member of this workspace." }, { status: 404 });
  }
  if (target.role === "owner") {
    return NextResponse.json({ error: "That person is already an owner." }, { status: 400 });
  }

  // Two-row swap in a transaction: new owner gets owner, old owner becomes admin.
  await prisma.$transaction([
    prisma.orgMembership.update({
      where: { id: target.id },
      data: { role: "owner" },
    }),
    prisma.orgMembership.updateMany({
      where: { organizationId: auth.organizationId, userId: auth.userId },
      data: { role: "admin" },
    }),
  ]);

  const newOwnerName = target.user.name || target.user.email;

  // In-app notification for the new owner.
  await createNotification({
    organizationId: auth.organizationId,
    type: "team",
    title: "Ownership transferred",
    message: `${auth.userName || "The previous owner"} made you the owner of ${auth.organizationName}.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Team] ownership notification failed:", err));

  // Emails: the new owner + the former owner.
  notifyOwnershipReceived({
    email: target.user.email,
    name: target.user.name,
    orgName: auth.organizationName,
    actorName: auth.userName || auth.userEmail,
  }).catch((err) => console.error("[Team] ownership-received email failed:", err));
  notifyOwnershipTransferred({
    email: auth.userEmail,
    name: auth.userName || null,
    orgName: auth.organizationName,
    newOwnerName,
  }).catch((err) => console.error("[Team] ownership-transferred email failed:", err));

  // Notify other admins so they know leadership changed.
  const otherAdmins = await prisma.orgMembership.findMany({
    where: { organizationId: auth.organizationId, role: { in: ["owner", "admin"] } },
    select: { user: { select: { email: true } } },
  });
  notifyAdminsOfActivity({
    recipients: otherAdmins.map((m) => m.user.email).filter((e) => e !== auth.userEmail && e !== target.user.email),
    orgName: auth.organizationName,
    summary: `${auth.userName || auth.userEmail} transferred ownership of ${auth.organizationName} to ${newOwnerName}.`,
  }).catch((err) => console.error("[Team] admin-activity email failed:", err));

  return NextResponse.json({
    success: true,
    message: `Ownership transferred to ${newOwnerName}. You're now an admin.`,
    newOwnerId: target.user.id,
  });
}
