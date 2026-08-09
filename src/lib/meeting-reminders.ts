import { prisma } from "./prisma";
import { sendMeetingConfirmations } from "./meeting-email";
import { meetingManageUrl } from "./meeting-codes";

/**
 * Pre-meeting reminders. A scheduled job (send-meeting-reminders cron) calls
 * processMeetingReminders() every few minutes; it emails BOTH the invitee and
 * the host ~30 minutes before a confirmed meeting starts, through the org's own
 * connected email account (same path as the confirmation — never the platform
 * Resend account).
 *
 * Idempotency: each meeting carries a `reminderSentAt` stamp. We claim it with a
 * conditional updateMany BEFORE sending, so two overlapping cron runs can never
 * double-remind the same meeting.
 */

// How far ahead of the meeting the reminder goes out.
const REMINDER_LEAD_MS = 30 * 60_000;

export async function processMeetingReminders(): Promise<{ sent: number; scanned: number }> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_LEAD_MS);

  // Confirmed, not yet reminded, starting within the next 30 minutes.
  const due = await prisma.meeting.findMany({
    where: {
      status: "confirmed",
      reminderSentAt: null,
      startsAt: { gt: now, lte: windowEnd },
    },
    take: 200,
    orderBy: { startsAt: "asc" },
  });

  if (due.length === 0) return { sent: 0, scanned: 0 };

  // Batch-load hosts + their booking-profile timezones (one query each, not N).
  const hostIds = [...new Set(due.map((m) => m.userId))];
  const [hosts, profiles] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: hostIds } }, select: { id: true, name: true, email: true } }),
    prisma.bookingProfile.findMany({ where: { userId: { in: hostIds } }, select: { userId: true, timezone: true } }),
  ]);
  const hostById = new Map(hosts.map((h) => [h.id, h]));
  const tzByUser = new Map(profiles.map((p) => [p.userId, p.timezone]));

  let sent = 0;
  for (const m of due) {
    // Claim the reminder FIRST (idempotency): flip reminderSentAt only while it
    // is still null. If this matches 0 rows, another run already took it.
    const claim = await prisma.meeting.updateMany({
      where: { id: m.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });
    if (claim.count === 0) continue;

    const host = hostById.get(m.userId);
    try {
      await sendMeetingConfirmations({
        meetingId: m.id,
        organizationId: m.organizationId,
        title: m.title,
        startsAt: m.startsAt,
        endsAt: m.endsAt,
        timezone: tzByUser.get(m.userId) || "UTC",
        location: m.location,
        meetingType: m.meetingType,
        meetLink: m.meetLink,
        hostName: host?.name || "Your host",
        hostEmail: host?.email || m.inviteeEmail,
        inviteeName: m.inviteeName,
        inviteeEmail: m.inviteeEmail,
        notes: m.notes,
        kind: "reminder",
        manageUrl: m.manageToken ? meetingManageUrl(m.manageToken) : undefined,
        bookingCode: m.bookingCode || undefined,
      });
      sent++;
    } catch (e) {
      // We keep the claim (don't un-stamp): better to miss a retry than to risk
      // spamming. sendMeetingConfirmations already swallows per-recipient errors.
      console.error("[meeting-reminders] send failed:", (e as Error)?.message);
    }
  }

  return { sent, scanned: due.length };
}
