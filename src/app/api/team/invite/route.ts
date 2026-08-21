import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendEmail } from "@/lib/email-sender";
import { sendEmail as sendTransactionalEmail } from "@/lib/email-service";
import { createNotification } from "@/lib/notifications";
import { SITE_URL } from "@/lib/site";
import { assignableRoles, canManageTeam, normalizeRole } from "@/lib/roles";
import { notifyInviteRevoked, notifyAdminsOfActivity } from "@/lib/team-email";
import { getPlanLimits } from "@/lib/plan-limits";

/** Emails of the org's owners/admins, excluding one user id (the actor). */
async function adminRecipients(organizationId: string, excludeUserId: string): Promise<string[]> {
  const admins = await prisma.orgMembership.findMany({
    where: { organizationId, role: { in: ["owner", "admin"] } },
    select: { user: { select: { id: true, email: true } } },
  });
  return admins
    .filter((a) => a.user.id !== excludeUserId && a.user.email)
    .map((a) => a.user.email);
}

/**
 * GET /api/team/invite — list pending invites for the org
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const invites = await prisma.teamInvite.findMany({
    where: { organizationId: auth.organizationId, status: "pending" },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, role: true, status: true, expiresAt: true, createdAt: true },
  });

  return NextResponse.json(invites);
}

/**
 * POST /api/team/invite — send a team invite
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!canManageTeam(auth.userRole)) {
    return NextResponse.json({ error: "Only owners and admins can invite" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const email = (body.email || "").trim().toLowerCase();
  // Role must be one the actor is actually allowed to grant (admins can't mint
  // other admins; nobody invites an owner). Falls back to viewer.
  const requested = normalizeRole(body.role);
  const role = assignableRoles(auth.userRole).includes(requested) ? requested : "viewer";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  // Everything below can hit the DB / email providers. Wrap it so a thrown
  // error always comes back as JSON — otherwise Next.js returns a plain-text
  // 500 ("An error occurred…") and the client's res.json() blows up with the
  // cryptic "Unexpected token 'A'… is not valid JSON".
  try {
  // Check org is organization type
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true, name: true, plan: true },
  });
  if (org?.accountType === "individual") {
    return NextResponse.json({ error: "Upgrade to Organization to invite team members" }, { status: 403 });
  }

  // Check member limit
  const memberCount = await prisma.user.count({
    where: { organizationId: auth.organizationId },
  });
  const pendingCount = await prisma.teamInvite.count({
    where: { organizationId: auth.organizationId, status: "pending" },
  });
  // Seat limit is derived from the org's CURRENT plan (the source of truth in
  // plan-limits.ts), not a stored column. This makes limit changes apply to
  // every org immediately and avoids the old `|| 3` fallback that misread a
  // legitimate free-tier 0 as "3 seats". +1 for the owner, who does not
  // consume a sub-account seat.
  const seatLimit = getPlanLimits(org?.plan ?? "free", org?.accountType ?? "organization").maxSubAccounts;
  const maxMembers = seatLimit + 1;
  if (memberCount + pendingCount >= maxMembers) {
    return NextResponse.json({ error: `Team limit reached (${maxMembers} members). Upgrade your plan for more.` }, { status: 403 });
  }

  // Check if already a member
  const existing = await prisma.user.findFirst({
    where: { email, organizationId: auth.organizationId },
  });
  if (existing) {
    return NextResponse.json({ error: "That person is already a team member." }, { status: 409 });
  }

  // Block re-inviting someone who already has a LIVE pending invite. The unique
  // constraint is on (email, organizationId) regardless of status, so the upsert
  // below would silently "re-send" — which is exactly why a second invite still
  // went out even after the client showed an error. Only let the upsert refresh
  // an invite that is expired or was revoked.
  const priorInvite = await prisma.teamInvite.findUnique({
    where: { email_organizationId: { email, organizationId: auth.organizationId } },
    select: { status: true, expiresAt: true },
  });
  if (priorInvite && priorInvite.status === "pending" && priorInvite.expiresAt > new Date()) {
    return NextResponse.json(
      { error: "That person already has a pending invite. Revoke it first to change their role or resend." },
      { status: 409 }
    );
  }

  // Upsert invite (re-send if expired/revoked)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  const invite = await prisma.teamInvite.upsert({
    where: { email_organizationId: { email, organizationId: auth.organizationId } },
    create: {
      organizationId: auth.organizationId,
      email,
      role,
      invitedBy: auth.userId,
      expiresAt,
    },
    update: {
      role,
      status: "pending",
      invitedBy: auth.userId,
      expiresAt,
      acceptedAt: null,
    },
  });

  // Send invite email
  const acceptUrl = `${SITE_URL}/api/team/invite/${invite.token}/accept`;
  const orgName = org?.name || "a team";

  const inviteHtml = `
    <h2>You've been invited!</h2>
    <p>${auth.userName || "A team member"} invited you to join <strong>${orgName}</strong> on LeadFlowX as a <strong>${role}</strong>.</p>
    <p><a href="${acceptUrl}" style="display:inline-block;padding:12px 24px;background:#3B82F6;color:white;text-decoration:none;border-radius:8px;font-weight:bold;">Accept Invite</a></p>
    <p style="color:#888;font-size:12px;">This invite expires in 7 days. If you didn't expect this, you can ignore it.</p>
  `;
  const inviteSubject = `You're invited to join ${orgName} on LeadFlowX`;

  let emailSent = false;

  // Try sending via org's connected email account first
  try {
    const emailAccount = await prisma.emailAccount.findFirst({
      where: { organizationId: auth.organizationId, isActive: true },
    });
    if (emailAccount) {
      await sendEmail({
        accountId: emailAccount.id,
        to: email,
        subject: inviteSubject,
        html: inviteHtml,
        organizationId: auth.organizationId,
      });
      emailSent = true;
    }
  } catch (err) {
    console.error("[Team] Failed to send invite via org email:", err);
  }

  // Fall back to platform transactional email (Resend)
  if (!emailSent) {
    try {
      const result = await sendTransactionalEmail({
        to: email,
        subject: inviteSubject,
        html: inviteHtml,
      });
      emailSent = result.success;
    } catch (err) {
      console.error("[Team] Failed to send invite via Resend:", err);
    }
  }

  // Notify the org that an invite went out.
  await createNotification({
    organizationId: auth.organizationId,
    type: "team",
    title: "Team invite sent",
    message: `${auth.userName || "A team member"} invited ${email} to join as ${role}.`,
    sendTelegram: false,
  }).catch((err) => console.error("[Team] Failed to create invite notification:", err));

  // Email the org's OTHER owners/admins so they know who invited whom. Best-effort.
  adminRecipients(auth.organizationId, auth.userId)
    .then((recipients) => {
      if (!recipients.length) return;
      return notifyAdminsOfActivity({
        recipients,
        orgName,
        summary: `${auth.userName || auth.userEmail} invited ${email} to join as ${role}.`,
      });
    })
    .catch((err) => console.error("[Team] Failed to notify admins of invite:", err));

  return NextResponse.json({
    success: true,
    emailSent,
    invite: { id: invite.id, email, role, expiresAt },
    ...(!emailSent ? { warning: "Invite saved but email could not be sent. Share the invite link manually." } : {}),
  }, { status: 201 });
  } catch (err) {
    console.error("[Team] Invite failed:", err);
    return NextResponse.json(
      { error: "Something went wrong sending that invite. Please try again." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/team/invite — revoke a pending invite
 */
export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const inviteId = searchParams.get("id");
  if (!inviteId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  // Read the invite first so the notification/emails can name who was revoked.
  const invite = await prisma.teamInvite.findFirst({
    where: { id: inviteId, organizationId: auth.organizationId, status: "pending" },
    select: { email: true },
  });

  await prisma.teamInvite.updateMany({
    where: { id: inviteId, organizationId: auth.organizationId, status: "pending" },
    data: { status: "revoked" },
  });

  if (invite) {
    const orgName = auth.organizationName || "the team";
    const actorName = auth.userName || auth.userEmail;

    await createNotification({
      organizationId: auth.organizationId,
      type: "team",
      title: "Invite revoked",
      message: `${actorName} revoked the invite to ${invite.email}.`,
      sendTelegram: false,
    }).catch((err) => console.error("[Team] Failed to create revoke notification:", err));

    // Tell the invitee their invite was pulled.
    notifyInviteRevoked({ email: invite.email, orgName, actorName }).catch((err) =>
      console.error("[Team] Failed to email revoked invitee:", err)
    );

    // Tell the other owners/admins who revoked whom.
    adminRecipients(auth.organizationId, auth.userId)
      .then((recipients) => {
        if (!recipients.length) return;
        return notifyAdminsOfActivity({
          recipients,
          orgName,
          summary: `${actorName} revoked the invite to ${invite.email}.`,
        });
      })
      .catch((err) => console.error("[Team] Failed to notify admins of revoke:", err));
  }

  return NextResponse.json({ success: true });
}
