import { sendEmail, wrapLifecycleEmail } from "./email-service";
import { SITE_URL } from "./site";

/**
 * Transactional team emails — sent to the person directly affected by a team
 * action (invited, revoked, removed, role changed) and, separately, to notify
 * other admins of activity. All sends are best-effort: callers wrap them in
 * .catch so a mail hiccup never blocks the underlying team operation.
 *
 * These are transactional (account/access changes), not marketing, so they are
 * not gated by marketing opt-out.
 */

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || SITE_URL;

function paragraph(text: string): string {
  return `<tr><td><p style="font-size:14px;color:#CBD5E1;margin:0 0 16px;line-height:1.6;">${text}</p></td></tr>`;
}

function heading(text: string): string {
  return `<tr><td><h1 style="font-size:22px;font-weight:700;margin:0 0 12px;color:#F8FAFC;text-align:center;">${text}</h1></td></tr>`;
}

function button(label: string, href: string): string {
  const styles =
    "display:inline-block;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;";
  return `<tr><td style="text-align:center;padding:8px 0 4px;"><a href="${href}" style="${styles}">${label}</a></td></tr>`;
}

/** Someone was invited to a team (the invitee). */
export async function notifyInvited(opts: {
  email: string;
  orgName: string;
  role: string;
  actorName: string;
  acceptUrl: string;
}) {
  const content =
    heading(`You're invited to ${opts.orgName}`) +
    paragraph(`${opts.actorName} invited you to join <strong style="color:#F8FAFC;">${opts.orgName}</strong> on LeadFlowX as a <strong style="color:#F8FAFC;">${opts.role}</strong>.`) +
    button("Accept invite", opts.acceptUrl) +
    paragraph(`<span style="font-size:12px;color:#64748B;">This invite expires in 7 days. If you weren't expecting it, you can ignore this email.</span>`);
  return sendEmail({
    to: opts.email,
    subject: `You're invited to join ${opts.orgName} on LeadFlowX`,
    html: wrapLifecycleEmail(content, "Team invite"),
  });
}

/** An invite was revoked before it was accepted (the invitee). */
export async function notifyInviteRevoked(opts: {
  email: string;
  orgName: string;
  actorName: string;
}) {
  const content =
    heading("Your invite was revoked") +
    paragraph(`The invite to join <strong style="color:#F8FAFC;">${opts.orgName}</strong> on LeadFlowX was revoked by ${opts.actorName}.`) +
    paragraph(`If you think this was a mistake, reach out to the team admin for a fresh invite.`);
  return sendEmail({
    to: opts.email,
    subject: `Your invite to ${opts.orgName} was revoked`,
    html: wrapLifecycleEmail(content, "Invite revoked"),
  });
}

/** A member was removed from a team (the removed member). */
export async function notifyMemberRemoved(opts: {
  email: string;
  name: string | null;
  orgName: string;
  actorName: string;
}) {
  const content =
    heading(`You've been removed from ${opts.orgName}`) +
    paragraph(`${opts.name ? opts.name + "," : "Hi,"} you were removed from the <strong style="color:#F8FAFC;">${opts.orgName}</strong> workspace on LeadFlowX by ${opts.actorName}.`) +
    paragraph(`Your personal account and workspace are unaffected — you can still sign in and use LeadFlowX. If you believe this was a mistake, contact the team admin.`) +
    button("Go to my workspace", `${APP_URL}/dashboard`);
  return sendEmail({
    to: opts.email,
    subject: `You've been removed from ${opts.orgName}`,
    html: wrapLifecycleEmail(content, "Removed from team"),
  });
}

/** A member's role changed (the affected member). */
export async function notifyRoleChanged(opts: {
  email: string;
  name: string | null;
  orgName: string;
  newRole: string;
  actorName: string;
}) {
  const content =
    heading("Your role was updated") +
    paragraph(`${opts.name ? opts.name + "," : "Hi,"} your role in <strong style="color:#F8FAFC;">${opts.orgName}</strong> is now <strong style="color:#F8FAFC;">${opts.newRole}</strong> (updated by ${opts.actorName}).`) +
    button("Open workspace", `${APP_URL}/settings/team`);
  return sendEmail({
    to: opts.email,
    subject: `Your role in ${opts.orgName} changed to ${opts.newRole}`,
    html: wrapLifecycleEmail(content, "Role updated"),
  });
}

/** The new owner: ownership handed to them. */
export async function notifyOwnershipReceived(opts: {
  email: string;
  name: string | null;
  orgName: string;
  actorName: string;
}) {
  const content =
    heading(`You're now the owner of ${opts.orgName}`) +
    paragraph(`${opts.name ? opts.name + "," : "Hi,"} ${opts.actorName} has transferred ownership of <strong style="color:#F8FAFC;">${opts.orgName}</strong> to you. You now have full control, including billing and the ability to manage every member.`) +
    button("Open workspace", `${APP_URL}/settings/team`);
  return sendEmail({
    to: opts.email,
    subject: `You're now the owner of ${opts.orgName}`,
    html: wrapLifecycleEmail(content, "Ownership transferred"),
  });
}

/** The previous owner: confirmation they stepped down (now an admin). */
export async function notifyOwnershipTransferred(opts: {
  email: string;
  name: string | null;
  orgName: string;
  newOwnerName: string;
}) {
  const content =
    heading("Ownership transferred") +
    paragraph(`${opts.name ? opts.name + "," : "Hi,"} you've transferred ownership of <strong style="color:#F8FAFC;">${opts.orgName}</strong> to <strong style="color:#F8FAFC;">${opts.newOwnerName}</strong>. Your role is now <strong style="color:#F8FAFC;">admin</strong>. If this wasn't you, contact support immediately.`) +
    button("Open workspace", `${APP_URL}/settings/team`);
  return sendEmail({
    to: opts.email,
    subject: `You transferred ownership of ${opts.orgName}`,
    html: wrapLifecycleEmail(content, "Ownership transferred"),
  });
}

/** Notify other admins/owners about team activity. */
export async function notifyAdminsOfActivity(opts: {
  recipients: string[]; // admin/owner emails, excluding the actor
  orgName: string;
  summary: string; // e.g. "Alex invited jordan@acme.com as viewer"
}) {
  const content =
    heading(`Team activity in ${opts.orgName}`) +
    paragraph(opts.summary) +
    button("View team", `${APP_URL}/settings/team`);
  const html = wrapLifecycleEmail(content, "Team activity");
  await Promise.all(
    opts.recipients.map((to) =>
      sendEmail({ to, subject: `Team activity in ${opts.orgName}`, html }).catch(() => ({ success: false }))
    )
  );
}
