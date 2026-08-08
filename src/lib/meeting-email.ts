import { sendEmail } from "./email-sender";
import { wrapLifecycleEmail } from "./email-service";
import { googleCalendarUrl, outlookCalendarUrl } from "./ics";
import { prisma } from "./prisma";
import { absoluteUrl } from "./site";

/**
 * Best-effort meeting confirmation / update emails. These are transactional, so a
 * failure here must never block the booking itself — callers should not await-throw.
 *
 * Delivery goes through the org's own connected email account (SMTP/Gmail) via
 * email-sender, NOT the platform Resend account — so it doesn't burn the shared
 * monthly Resend quota. We resolve the org's active account explicitly because
 * email-sender's fallback isn't org-scoped.
 *
 * Styling uses the dark platform layout (wrapLifecycleEmail) so the mail matches
 * the app theme. We pre-wrap into a full HTML document so email-sender doesn't
 * re-wrap it in the light outreach template.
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
  /** new booking, reschedule/detail change, or cancellation. */
  kind?: "confirmed" | "updated" | "cancelled";
  /** Optional public self-manage URL (cancel/reschedule) shown to the invitee. */
  manageUrl?: string;
  /** Optional booking code shown to the invitee so they can find their booking. */
  bookingCode?: string;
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

// Inner HTML fragment styled for the dark wrapper (getEmailWrapper expects a
// <tr><td>…</td></tr> block; colors match the platform dark palette).
function meetingContent(m: MeetingEmailInput, forHost: boolean): string {
  const when = formatRange(m.startsAt, m.endsAt, m.timezone || "UTC");
  const icsUrl = absoluteUrl(`/api/meetings/${m.meetingId}/ics`);
  const calLink = {
    title: m.title,
    description: m.notes,
    location: m.location,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
  };
  const googleUrl = googleCalendarUrl(calLink);
  const outlookUrl = outlookCalendarUrl(calLink);
  const other = forHost
    ? `${m.inviteeName} (${m.inviteeEmail})`
    : `${m.hostName} (${m.hostEmail})`;
  const cancelled = m.kind === "cancelled";
  const updated = m.kind === "updated";
  const heading = cancelled ? "Meeting cancelled" : updated ? "Meeting updated" : "Meeting confirmed";
  const lead = cancelled
    ? "This meeting has been cancelled. The details below are for your reference."
    : updated
      ? "The details for your meeting have changed. The latest are below."
      : forHost
        ? "A new meeting has been booked."
        : `You're booked with ${m.hostName}.`;

  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#94A3B8;width:90px;vertical-align:top;font-size:13px;">${label}</td><td style="padding:6px 0;color:#F8FAFC;font-weight:600;font-size:14px;">${value}</td></tr>`;

  // Invitee gets a "Manage booking" button + booking code so they can self-serve
  // reschedule/cancel without a login. Hosts manage from inside the app instead.
  const showManage = !forHost && !cancelled && !!m.manageUrl;
  const codeBlock =
    !forHost && m.bookingCode
      ? `<p style="font-size:13px;color:#94A3B8;text-align:center;margin:16px 0 0;">Your booking code: <strong style="color:#F8FAFC;letter-spacing:2px;">${escapeHtml(m.bookingCode)}</strong></p>`
      : "";

  return `<tr><td>
    <h1 style="font-size:22px;font-weight:700;margin:0 0 8px;color:#F8FAFC;text-align:center;">${heading}</h1>
    <p style="font-size:14px;color:#94A3B8;text-align:center;margin:0 0 24px;">${escapeHtml(lead)}</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:rgba(59,130,246,0.08);border:1px solid rgba(59,130,246,0.2);border-radius:12px;margin-bottom:24px;">
      <tr><td style="padding:20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          ${row("What", escapeHtml(m.title))}
          ${row("When", escapeHtml(when))}
          ${row("With", escapeHtml(other))}
          ${m.location ? row("Where", escapeHtml(m.location)) : ""}
          ${m.notes ? row("Notes", escapeHtml(m.notes)) : ""}
        </table>
      </td></tr>
    </table>
    ${
      cancelled
        ? ""
        : `<table width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="text-align:center;padding-bottom:10px;">
        <a href="${googleUrl}" style="display:inline-block;background:linear-gradient(135deg,#3B82F6,#8B5CF6);color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Add to Google Calendar</a>
      </td></tr>
      <tr><td style="text-align:center;">
        <a href="${outlookUrl}" style="display:inline-block;margin:0 4px;background:rgba(255,255,255,0.08);color:#F8FAFC;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;">Outlook</a>
        <a href="${icsUrl}" style="display:inline-block;margin:0 4px;background:rgba(255,255,255,0.08);color:#F8FAFC;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;">Download .ics</a>
        ${showManage ? `<a href="${m.manageUrl}" style="display:inline-block;margin:0 4px;background:rgba(255,255,255,0.08);color:#F8FAFC;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;">Reschedule or cancel</a>` : ""}
      </td></tr>
    </table>${codeBlock}`
    }
    ${cancelled ? "" : `<p style="font-size:12px;color:#64748B;text-align:center;margin:20px 0 0;">One tap adds it to Google or Outlook. The .ics file works with Apple Calendar and desktop apps.</p>`}
  </td></tr>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Resolve the org's own sending account so email-sender uses it (its own
// fallback is not org-scoped). Prefer the org default, else any active account.
async function resolveOrgAccountId(organizationId: string): Promise<string | null> {
  const preferred = await prisma.emailAccount.findFirst({
    where: { organizationId, isActive: true, isDefault: true },
    select: { id: true },
  });
  if (preferred) return preferred.id;
  const anyActive = await prisma.emailAccount.findFirst({
    where: { organizationId, isActive: true },
    select: { id: true },
  });
  return anyActive?.id ?? null;
}

/** Send confirmations to both invitee and host. Never throws. */
export async function sendMeetingConfirmations(m: MeetingEmailInput): Promise<void> {
  const accountId = await resolveOrgAccountId(m.organizationId);
  if (!accountId) {
    console.error(
      `[meeting-email] no active email account for org ${m.organizationId}; skipping confirmations for meeting ${m.meetingId}`,
    );
    return;
  }

  const verb = m.kind === "cancelled" ? "Cancelled" : m.kind === "updated" ? "Updated" : "Confirmed";

  // Pre-wrap so email-sender doesn't apply the light outreach template.
  const inviteeHtml = wrapLifecycleEmail(meetingContent(m, false), m.title);
  const hostHtml = wrapLifecycleEmail(meetingContent(m, true), m.title);

  const tasks = [
    sendEmail({
      to: m.inviteeEmail,
      subject: `${verb}: ${m.title}`,
      html: inviteeHtml,
      accountId,
      organizationId: m.organizationId,
      isTest: false,
    }).catch((e) => console.error("[meeting-email invitee]", e?.message)),
    sendEmail({
      to: m.hostEmail,
      subject: `${verb} meeting: ${m.title}`,
      html: hostHtml,
      accountId,
      organizationId: m.organizationId,
      isTest: true, // host copy: don't treat as a lead-facing send
    }).catch((e) => console.error("[meeting-email host]", e?.message)),
  ];
  await Promise.allSettled(tasks);
}
