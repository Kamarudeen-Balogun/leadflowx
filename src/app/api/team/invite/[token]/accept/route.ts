import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";

/**
 * GET /api/team/invite/[token]/accept
 * Accepts a team invite. If the user already has an account, they join the org.
 * If not, redirect to signup with the invite token pre-filled.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const appUrl = SITE_URL;

  const invite = await prisma.teamInvite.findUnique({ where: { token } });

  if (!invite || invite.status !== "pending") {
    return NextResponse.redirect(`${appUrl}/login?error=${encodeURIComponent("Invite is invalid or has already been used.")}`);
  }

  if (invite.expiresAt < new Date()) {
    await prisma.teamInvite.update({ where: { id: invite.id }, data: { status: "expired" } });
    return NextResponse.redirect(`${appUrl}/login?error=${encodeURIComponent("This invite has expired. Ask your team admin for a new one.")}`);
  }

  // Check if a user with this email already exists
  const existingUser = await prisma.user.findUnique({ where: { email: invite.email } });

  if (existingUser) {
    // If they're already in this org, just mark accepted
    if (existingUser.organizationId === invite.organizationId) {
      await prisma.teamInvite.update({
        where: { id: invite.id },
        data: { status: "accepted", acceptedAt: new Date() },
      });
      return NextResponse.redirect(`${appUrl}/dashboard`);
    }

    // Move user to the new org with the invited role
    await prisma.user.update({
      where: { id: existingUser.id },
      data: { organizationId: invite.organizationId, role: invite.role },
    });

    await prisma.teamInvite.update({
      where: { id: invite.id },
      data: { status: "accepted", acceptedAt: new Date() },
    });

    return NextResponse.redirect(`${appUrl}/dashboard`);
  }

  // No user yet — redirect to signup with invite context
  const signupUrl = `${appUrl}/signup?invite=${token}&email=${encodeURIComponent(invite.email)}`;
  return NextResponse.redirect(signupUrl);
}
