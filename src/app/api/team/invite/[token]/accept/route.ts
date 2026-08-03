import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { SITE_URL } from "@/lib/site";

/**
 * GET /api/team/invite/[token]/accept
 *
 * Session-aware invite acceptance. The old version attached the invite to
 * whatever user matched the invite email WITHOUT checking who was actually
 * logged in — so clicking a link could drop you "into the app" against an
 * account you never signed into (blank settings, someone else's data). This
 * rewrite routes by the real session:
 *
 *   • Logged in as the invited email        → join + switch + team page (toast)
 *   • Logged in as a DIFFERENT email         → "wrong account" status page
 *   • Not logged in, account exists          → login (carries the invite back)
 *   • Not logged in, no account yet          → signup (carries the invite)
 *
 * Terminal/blocked invite states (invalid / used / revoked / expired) render the
 * themed status page at /invite/[token]?status=… instead of a raw error.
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
    return NextResponse.redirect(statusPage(invite.status === "revoked" ? "revoked" : "used"));
  }
  if (invite.expiresAt < new Date()) {
    await prisma.teamInvite.update({ where: { id: invite.id }, data: { status: "expired" } });
    return NextResponse.redirect(statusPage("expired"));
  }

  const inviteEmail = invite.email.toLowerCase();
  const auth = await getAuthContext();

  // ── Not logged in ──────────────────────────────────────────────────────────
  // Send them through auth first, carrying the invite so we return here once a
  // real session exists. Whether an account already exists for the invited email
  // decides login vs signup.
  if (!auth) {
    const existingUser = await prisma.user.findUnique({
      where: { email: inviteEmail },
      select: { id: true },
    });
    const q = `invite=${token}&email=${encodeURIComponent(invite.email)}`;
    return NextResponse.redirect(
      existingUser ? `${appUrl}/auth/login?${q}` : `${appUrl}/auth/signup?${q}`
    );
  }

  // ── Logged in as a different person ─────────────────────────────────────────
  // Never attach the invite to the wrong account. Ask them to switch accounts.
  if (auth.userEmail.toLowerCase() !== inviteEmail) {
    return NextResponse.redirect(statusPage("wrong_account"));
  }

  // ── Logged in as the invited email → join + switch ──────────────────────────
  const existingMembership = await prisma.orgMembership.findUnique({
    where: {
      userId_organizationId: { userId: auth.userId, organizationId: invite.organizationId },
    },
    select: { id: true },
  });
  const alreadyMember = !!existingMembership;

  // Add a membership for the invited org (non-destructive — the user keeps every
  // org they already belong to) and make it the active workspace. Idempotent via
  // upsert, so re-clicking a still-pending invite just re-selects the workspace.
  await prisma.$transaction([
    prisma.orgMembership.upsert({
      where: {
        userId_organizationId: { userId: auth.userId, organizationId: invite.organizationId },
      },
      create: {
        userId: auth.userId,
        organizationId: invite.organizationId,
        role: invite.role,
      },
      update: { role: invite.role },
    }),
    prisma.user.update({
      where: { id: auth.userId },
      data: { activeOrganizationId: invite.organizationId },
    }),
    prisma.teamInvite.update({
      where: { id: invite.id },
      data: { status: "accepted", acceptedAt: new Date() },
    }),
  ]);

  if (!alreadyMember) {
    await createNotification({
      organizationId: invite.organizationId,
      type: "team",
      title: "Invite accepted",
      message: `${auth.userName || auth.userEmail} joined the team as ${invite.role}.`,
      sendTelegram: false,
    }).catch((err) => console.error("[Team] Failed to create accept notification:", err));
  }

  // Land on the team page with a success flag so the UI can toast + explain the
  // workspace switch (and how billing works for their role).
  const joinedFlag = alreadyMember ? "joined=already" : "joined=1";
  return NextResponse.redirect(`${appUrl}/settings/team?${joinedFlag}`);
}
