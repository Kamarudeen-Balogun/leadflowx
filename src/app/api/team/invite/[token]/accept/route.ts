import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";
import { SITE_URL } from "@/lib/site";

/**
 * GET /api/team/invite/[token]/accept
 * Accepts a team invite. If the user already has an account, they join the org
 * as an ADDITIONAL workspace (non-destructive — their existing orgs are kept)
 * and the new org becomes their active workspace. If they have no account,
 * redirect to signup with the invite token pre-filled.
 *
 * Terminal/blocked states redirect to the styled status page at /invite/[token]
 * (with a ?status= reason) instead of dumping a raw error querystring on a
 * login screen.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const appUrl = SITE_URL;
  const statusPage = (status: string) =>
    `${appUrl}/invite/${token}?status=${encodeURIComponent(status)}`;

  const invite = await prisma.teamInvite.findUnique({ where: { token } });

  if (!invite) {
    return NextResponse.redirect(statusPage("invalid"));
  }
  if (invite.status !== "pending") {
    // Already accepted / revoked → show a themed explanation, not a raw error.
    return NextResponse.redirect(statusPage(invite.status === "revoked" ? "revoked" : "used"));
  }

  if (invite.expiresAt < new Date()) {
    await prisma.teamInvite.update({ where: { id: invite.id }, data: { status: "expired" } });
    return NextResponse.redirect(statusPage("expired"));
  }

  // Check if a user with this email already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: invite.email },
    include: { memberships: { where: { organizationId: invite.organizationId } } },
  });

  if (existingUser) {
    const alreadyMember = existingUser.memberships.length > 0;

    // Multi-workspace: add a membership for the invited org (non-destructive —
    // the user keeps every org they already belong to) and make it their active
    // workspace so they land in the right place. Idempotent via upsert, so
    // re-clicking a still-pending invite just re-selects the workspace.
    await prisma.$transaction([
      prisma.orgMembership.upsert({
        where: {
          userId_organizationId: {
            userId: existingUser.id,
            organizationId: invite.organizationId,
          },
        },
        create: {
          userId: existingUser.id,
          organizationId: invite.organizationId,
          role: invite.role,
        },
        update: { role: invite.role },
      }),
      prisma.user.update({
        where: { id: existingUser.id },
        data: { activeOrganizationId: invite.organizationId },
      }),
      prisma.teamInvite.update({
        where: { id: invite.id },
        data: { status: "accepted", acceptedAt: new Date() },
      }),
    ]);

    // Notify the org that the invite was accepted (skip if they were already a
    // member and just re-selected the workspace).
    if (!alreadyMember) {
      await createNotification({
        organizationId: invite.organizationId,
        type: "team",
        title: "Invite accepted",
        message: `${existingUser.name || existingUser.email} joined the team as ${invite.role}.`,
        sendTelegram: false,
      }).catch((err) => console.error("[Team] Failed to create accept notification:", err));
    }

    return NextResponse.redirect(`${appUrl}/dashboard`);
  }

  // No user yet — redirect to signup with invite context so the signup flow
  // joins the inviter's org instead of creating a brand-new one.
  const signupUrl = `${appUrl}/auth/signup?invite=${token}&email=${encodeURIComponent(invite.email)}`;
  return NextResponse.redirect(signupUrl);
}
