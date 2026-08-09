import { sendEmail } from "./email-sender";
import { wrapLifecycleEmail } from "./email-service";
import { googleCalendarUrl, outlookCalendarUrl } from "./ics";
import { prisma } from "./prisma";
import { absoluteUrl } from "./site";

/**
 * Best-effort meeting confirmation / update / reminder emails. These are
 * transactional, so a failure here must never block the booking itself —
 * callers should not await-throw.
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
  /** "video" | "in_person" | "phone" — drives the "Where" line + Join button. */
  meetingType?: string | null;
  /** Video join URL (auto Google Meet or a custom link). Renders a Join button. */
  meetLink?: string | null;
  hostName: string;
  hostEmail: string;
  inviteeName: string;
  inviteeEmail: string;
  notes?: string | null;
  /** new booking, reschedule/detail change, cancellation, or a pre-meeting reminder. */
  kind?: "confirmed" | "updated" | "cancelled" | "reminder";
  /** Optional public self-manage URL (cancel/reschedule) shown to the invitee. */
  manageUrl?: string;
  /** Optional booking code shown to the invitee so they can find their booking. */
  bookingCode?: string;
}

// ── Palette (matches the dark app theme) ─────────────────────────────────────
const C = {
  text: "#F8FAFC",
  sub: "#94A3B8",
  muted: "#64748B",
  faint: "#475569",
  card: "rgba(148,163,184,0.06)",
  cardBorder: "rgba(148,163,184,0.16)",
  blue: "#3B82F6",
  violet: "#8B5CF6",
  green: "#22C55E",
  amber: "#F59E0B",
  red: "#EF4444",
};

// Accent per email kind: drives the status pill + hero date block gradient.
function accentFor(kind: MeetingEmailInput["kind"]) {
  switch (kind) {
    case "cancelled":
      return { from: C.red, to: "#B91C1C", label: "Cancelled", glyph: "✕" };
    case "updated":
      return { from: C.amber, to: "#D97706", label: "Updated", glyph: "✎" };
    case "reminder":
      return { from: C.violet, to: C.blue, label: "Starting soon", glyph: "🔔" };
    default:
      return { from: C.blue, to: C.violet, label: "Confirmed", glyph: "✓" };
  }
}

function formatParts(start: Date, timezone: string) {
  try {
    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: timezone }).format(start);
    const day = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: timezone }).format(start);
    const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: timezone }).format(start);
    return { weekday, day, month };
  } catch {
    return { weekday: "", day: `${start.getUTCDate()}`, month: "" };
  }
}

function formatRange(start: Date, end: Date, timezone: string): string {
  try {
    const dateFmt = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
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

function formatTimeOnly(start: Date, end: Date, timezone: string): string {
  try {
    const timeFmt = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
      timeZoneName: "short",
    });
    return `${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  } catch {
    return `${start.toUTCString()} – ${end.toUTCString()}`;
  }
}

// Inner HTML fragment styled for the dark wrapper (getEmailWrapper expects a
// <tr><td>…</td></tr> block; colors match the platform dark palette).
function meetingContent(m: MeetingEmailInput, forHost: boolean): string {
  const icsUrl = absoluteUrl(`/api/meetings/${m.meetingId}/ics`);
  const accent = accentFor(m.kind);
  const cancelled = m.kind === "cancelled";
  const reminder = m.kind === "reminder";
  const updated = m.kind === "updated";

  const parts = formatParts(m.startsAt, m.timezone || "UTC");
  const timeLine = formatTimeOnly(m.startsAt, m.endsAt, m.timezone || "UTC");
  const fullWhen = formatRange(m.startsAt, m.endsAt, m.timezone || "UTC");

  // Derive the meeting type + a type-aware "Where" line. For video we keep the
  // row short (a label) — the actual URL is the Join button.
  const type = m.meetingType || (m.meetLink ? "video" : m.location ? "in_person" : "");
  const typeIcon = type === "phone" ? "📞" : type === "in_person" ? "📍" : "🎥";
  const whereLabel = type === "phone" ? "Call" : type === "in_person" ? "Where" : "Join";
  const whereValue =
    type === "video"
      ? m.location || "Video call"
      : type === "phone"
        ? m.location || "Phone call"
        : type === "in_person"
          ? m.location || "In person"
          : m.location || "";
  // Only surface a Join button for a genuine http(s) link.
  const joinLink = m.meetLink && /^https?:\/\//i.test(m.meetLink) ? m.meetLink : "";

  // The location we hand to add-to-calendar deep-links and the .ics.
  const calLocation = type === "video" ? joinLink || m.location || null : m.location || null;
  const calLink = {
    title: m.title,
    description: m.notes,
    location: calLocation,
    startsAt: m.startsAt,
    endsAt: m.endsAt,
  };
  const googleUrl = googleCalendarUrl(calLink);
  const outlookUrl = outlookCalendarUrl(calLink);
  const other = forHost ? `${m.inviteeName} · ${m.inviteeEmail}` : `${m.hostName} · ${m.hostEmail}`;

  const heading = cancelled
    ? "Meeting cancelled"
    : reminder
      ? "Your meeting is coming up"
      : updated
        ? "Meeting updated"
        : "You're all set";
  const lead = cancelled
    ? "This meeting has been cancelled. The details below are for your reference."
    : reminder
      ? forHost
        ? `A quick heads-up — your meeting with ${m.inviteeName} starts soon.`
        : `A quick heads-up — your meeting with ${m.hostName} starts soon.`
      : updated
        ? "The details for your meeting have changed. Here's the latest."
        : forHost
          ? `${m.inviteeName} is booked in. Here are the details.`
          : `You're booked with ${m.hostName}. Here are the details.`;

  // Detail row with an emoji glyph in a fixed-width leading cell.
  const row = (glyph: string, label: string, value: string) =>
    `<tr>
      <td style="padding:11px 0;border-top:1px solid ${C.cardBorder};width:34px;vertical-align:top;font-size:16px;line-height:20px;">${glyph}</td>
      <td style="padding:11px 0;border-top:1px solid ${C.cardBorder};vertical-align:top;">
        <div style="color:${C.sub};font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin:0 0 2px;">${label}</div>
        <div style="color:${C.text};font-size:14px;font-weight:600;line-height:20px;">${value}</div>
      </td>
    </tr>`;

  // Ghost pill button (secondary CTAs).
  const ghost = (href: string, text: string) =>
    `<a href="${href}" style="display:inline-block;margin:4px;background:rgba(255,255,255,0.06);border:1px solid ${C.cardBorder};color:${C.text};padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600;font-size:13px;">${text}</a>`;

  const showManage = !forHost && !cancelled && !!m.manageUrl;
  const codeBlock =
    !forHost && m.bookingCode && !cancelled
      ? `<p style="font-size:12px;color:${C.sub};text-align:center;margin:18px 0 0;">Booking code&nbsp;·&nbsp;<strong style="color:${C.text};letter-spacing:3px;font-size:13px;">${escapeHtml(m.bookingCode)}</strong></p>`
      : "";

  // Reminder gets an urgency banner above the card.
  const reminderBanner = reminder
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
        <tr><td style="background:linear-gradient(135deg,rgba(139,92,246,0.18),rgba(59,130,246,0.18));border:1px solid rgba(139,92,246,0.35);border-radius:12px;padding:14px 18px;text-align:center;">
          <span style="color:${C.text};font-size:14px;font-weight:700;">🔔 Starting soon — ${escapeHtml(timeLine)}</span>
        </td></tr>
      </table>`
    : "";

  return `<tr><td>
    <!-- Status pill -->
    <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 16px;">
      <tr><td style="background:linear-gradient(135deg,${accent.from},${accent.to});border-radius:999px;padding:7px 16px;">
        <span style="color:#fff;font-size:12px;font-weight:700;letter-spacing:0.3px;">${accent.glyph}&nbsp;&nbsp;${accent.label}</span>
      </td></tr>
    </table>

    <h1 style="font-size:24px;font-weight:800;margin:0 0 8px;color:${C.text};text-align:center;letter-spacing:-0.4px;">${escapeHtml(heading)}</h1>
    <p style="font-size:14px;color:${C.sub};text-align:center;margin:0 0 24px;line-height:1.6;">${escapeHtml(lead)}</p>

    ${reminderBanner}

    <!-- Hero: date block + title/time -->
    <table width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border:1px solid ${C.cardBorder};border-radius:16px;margin-bottom:8px;${cancelled ? "opacity:0.72;" : ""}">
      <tr>
        <td style="padding:18px;width:78px;vertical-align:middle;">
          <table cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,${accent.from},${accent.to});border-radius:12px;width:72px;">
            <tr><td style="padding:12px 0 2px;text-align:center;color:rgba(255,255,255,0.85);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">${escapeHtml(parts.weekday)}</td></tr>
            <tr><td style="padding:0;text-align:center;color:#fff;font-size:30px;font-weight:800;line-height:1;">${escapeHtml(parts.day)}</td></tr>
            <tr><td style="padding:2px 0 12px;text-align:center;color:rgba(255,255,255,0.85);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">${escapeHtml(parts.month)}</td></tr>
          </table>
        </td>
        <td style="padding:18px 18px 18px 4px;vertical-align:middle;">
          <div style="color:${C.text};font-size:17px;font-weight:700;line-height:1.35;margin:0 0 6px;${cancelled ? "text-decoration:line-through;" : ""}">${escapeHtml(m.title)}</div>
          <div style="color:${C.sub};font-size:13px;line-height:1.5;">🕑&nbsp; ${escapeHtml(timeLine)}</div>
          <div style="color:${C.muted};font-size:12px;line-height:1.5;margin-top:2px;">${escapeHtml(fullWhen)}</div>
        </td>
      </tr>
    </table>

    <!-- Details -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
      ${row(forHost ? "👤" : "👤", forHost ? "Guest" : "Host", escapeHtml(other))}
      ${whereValue ? row(typeIcon, whereLabel, escapeHtml(whereValue)) : ""}
      ${m.notes ? row("📝", "Notes", escapeHtml(m.notes)) : ""}
    </table>

    ${
      cancelled
        ? `<p style="font-size:13px;color:${C.sub};text-align:center;margin:0;">If this was a mistake, just book again${showManage ? "" : ""}.</p>`
        : `<table width="100%" cellpadding="0" cellspacing="0">
      ${
        joinLink
          ? `<tr><td style="text-align:center;padding-bottom:14px;">
        <a href="${escapeHtml(joinLink)}" style="display:inline-block;background:linear-gradient(135deg,${C.green},#16A34A);color:#fff;padding:15px 40px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;box-shadow:0 4px 14px rgba(34,197,94,0.35);">${reminder ? "Join now" : "Join the call"} →</a>
      </td></tr>`
          : ""
      }
      <tr><td style="text-align:center;padding-bottom:6px;">
        <a href="${googleUrl}" style="display:inline-block;background:linear-gradient(135deg,${C.blue},${C.violet});color:#fff;padding:13px 30px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;">Add to Google Calendar</a>
      </td></tr>
      <tr><td style="text-align:center;">
        ${ghost(outlookUrl, "Outlook")}
        ${ghost(icsUrl, "Apple / .ics")}
        ${showManage ? ghost(m.manageUrl!, "Reschedule / cancel") : ""}
      </td></tr>
    </table>${codeBlock}
    <p style="font-size:12px;color:${C.faint};text-align:center;margin:20px 0 0;line-height:1.6;">Add it once and it lands in your calendar with a reminder. The .ics works with Apple Calendar and desktop apps.</p>`
    }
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

// Subject-line prefix per kind.
function subjectVerb(kind: MeetingEmailInput["kind"]): string {
  switch (kind) {
    case "cancelled":
      return "Cancelled";
    case "updated":
      return "Updated";
    case "reminder":
      return "Reminder";
    default:
      return "Confirmed";
  }
}

/** Send confirmations to both invitee and host. Never throws. */
export async function sendMeetingConfirmations(m: MeetingEmailInput): Promise<void> {
  const accountId = await resolveOrgAccountId(m.organizationId);
  if (!accountId) {
    console.error(
      `[meeting-email] no active email account for org ${m.organizationId}; skipping ${m.kind || "confirmed"} for meeting ${m.meetingId}`,
    );
    return;
  }

  const verb = subjectVerb(m.kind);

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
