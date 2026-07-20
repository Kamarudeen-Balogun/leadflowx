import { sendEmail } from "./email-sender";
import { absoluteUrl } from "./site";

/**
 * Best-effort meeting confirmation emails. These are transactional, so a failure
 * here must never block the booking itself — callers should not await-throw.
 */

interface MeetingEmailInput {
  meetingId: string;
  organizationId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  location?: string | null;
  hostName: string;
  hostEmail: string;
  inviteeName: string;
  inviteeEmail: string;
  notes?: string | null;
}

function formatRange(start: Date, end: Date, timezone: string): string {
  try {
    const dateFmt = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: timezone,
    });
    const timeFmt = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
      timeZoneName: "short",
    });
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  } catch {
    return `${start.toUTCString()} – ${end.toUTCString()}`;
  }
}

function meetingBody(m: MeetingEmailInput, forHost: boolean): string {
  const when = formatRange(m.startsAt, m.endsAt, m.timezone || "UTC");
  const icsUrl = absoluteUrl(`/api/meetings/${m.meetingId}/ics`);
  const other = forHost
    ? `${m.inviteeName} (${m.inviteeEmail})`
    : `${m.hostName} (${m.hostEmail})`;

  return `
    <h2 style="margin:0 0 12px;font-size:20px;">Meeting confirmed</h2>
    <p style="margin:0 0 16px;">${forHost ? "A new meeting has been booked." : `You're booked with ${m.hostName}.`}</p>
    <table style="width:100%;border-collapse:collapse;margin:0 0 16px;">
      <tr><td style="padding:6px 0;color:#6b7280;width:110px;">What</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(m.title)}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">When</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(when)}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">With</td><td style="padding:6px 0;">${escapeHtml(other)}</td></tr>
      ${m.location ? `<tr><td style="padding:6px 0;color:#6b7280;">Where</td><td style="padding:6px 0;">${escapeHtml(m.location)}</td></tr>` : ""}
      ${m.notes ? `<tr><td style="padding:6px 0;color:#6b7280;">Notes</td><td style="padding:6px 0;">${escapeHtml(m.notes)}</td></tr>` : ""}
    </table>
    <p style="margin:0 0 16px;">
      <a href="${icsUrl}" style="display:inline-block;padding:10px 18px;background:#6366F1;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">Add to calendar</a>
    </p>
    <p style="margin:0;color:#6b7280;font-size:13px;">The calendar file (.ics) works with Google Calendar, Outlook, and Apple Calendar.</p>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Send confirmations to both invitee and host. Never throws. */
export async function sendMeetingConfirmations(m: MeetingEmailInput): Promise<void> {
  const subject = `Confirmed: ${m.title}`;
  const tasks = [
    sendEmail({
      to: m.inviteeEmail,
      subject,
      html: meetingBody(m, false),
      organizationId: m.organizationId,
      isTest: false,
    }).catch((e) => console.error("[meeting-email invitee]", e?.message)),
    sendEmail({
      to: m.hostEmail,
      subject: `New meeting: ${m.title}`,
      html: meetingBody(m, true),
      organizationId: m.organizationId,
      isTest: true, // host copy: don't treat as a lead-facing send
    }).catch((e) => console.error("[meeting-email host]", e?.message)),
  ];
  await Promise.allSettled(tasks);
}
