import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sendMeetingConfirmations } from "@/lib/meeting-email";
import { meetingManageUrl } from "@/lib/meeting-codes";
import { overlapsAny } from "@/lib/scheduling";
import { createNotification } from "@/lib/notifications";
import { dispatchWebhookEvent } from "@/lib/outbound-webhooks";
import { patchMeetingCalendarEvent, removeMeetingCalendarEvent } from "@/lib/google-calendar";
import { sanitizeUrl } from "@/lib/sanitize";

// Meeting delivery types the API accepts. Anything else is ignored on edit.
const MEETING_TYPES = new Set(["video", "in_person", "phone"]);

// PATCH /api/meetings/[id] — update a meeting. Owner only.
// Supports two kinds of change:
//   • status only (confirmed/cancelled/completed)
//   • reschedule / edit details (startsAt, endsAt, title, location, notes)
// When the schedule or details change, both host and invitee are re-notified
// with the updated .ics so everyone involved stays in sync.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, organizationId: auth.organizationId, userId: auth.userId },
  });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data: any = {};
  let scheduleOrDetailsChanged = false;

  // ── Status change ─────────────────────────────────────────────────────────
  if (body.status != null) {
    const status = String(body.status);
    const allowed = ["confirmed", "cancelled", "completed"];
    if (!allowed.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = status;
    data.cancelledAt = status === "cancelled" ? new Date() : null;
  }

  // ── Reschedule (time change) ──────────────────────────────────────────────
  let startsAt = meeting.startsAt;
  let endsAt = meeting.endsAt;
  if (body.startsAt != null || body.endsAt != null) {
    const newStart = body.startsAt != null ? new Date(body.startsAt) : meeting.startsAt;
    const newEnd = body.endsAt != null ? new Date(body.endsAt) : meeting.endsAt;
    if (isNaN(newStart.getTime()) || isNaN(newEnd.getTime())) {
      return NextResponse.json({ error: "Invalid start/end time" }, { status: 400 });
    }
    if (newEnd <= newStart) {
      return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
    }

    // Guard against double-booking the host (ignore this meeting itself).
    const others = await prisma.meeting.findMany({
      where: {
        userId: auth.userId,
        organizationId: auth.organizationId,
        status: "confirmed",
        id: { not: meeting.id },
      },
      select: { startsAt: true, endsAt: true },
    });
    if (overlapsAny(newStart, newEnd, others)) {
      return NextResponse.json({ error: "This time overlaps another meeting on your calendar" }, { status: 409 });
    }

    data.startsAt = newStart;
    data.endsAt = newEnd;
    data.rescheduledAt = new Date();
    startsAt = newStart;
    endsAt = newEnd;
    scheduleOrDetailsChanged = true;
  }

  // ── Detail edits ──────────────────────────────────────────────────────────
  if (typeof body.title === "string" && body.title.trim()) {
    data.title = body.title.trim().slice(0, 200);
    scheduleOrDetailsChanged = true;
  }
  if (typeof body.location === "string") {
    data.location = body.location.trim().slice(0, 500) || null;
    scheduleOrDetailsChanged = true;
  }
  if (typeof body.notes === "string") {
    data.notes = body.notes.trim().slice(0, 2000) || null;
    scheduleOrDetailsChanged = true;
  }

  // ── Meeting type / custom video link ──────────────────────────────────────
  // Switching type (video/in_person/phone) or pasting a Zoom/Teams link. A
  // non-video type clears any custom link; a custom link is only kept for video.
  let effectiveType = meeting.meetingType;
  if (body.meetingType != null && MEETING_TYPES.has(String(body.meetingType))) {
    effectiveType = String(body.meetingType);
    data.meetingType = effectiveType;
    scheduleOrDetailsChanged = true;
  }
  if (body.meetLink != null) {
    const link = String(body.meetLink) ? sanitizeUrl(String(body.meetLink)).slice(0, 1000) : "";
    // Only persist a custom link on a video meeting; otherwise drop it.
    data.meetLink = effectiveType === "video" && link ? link : null;
    scheduleOrDetailsChanged = true;
  } else if (data.meetingType && effectiveType !== "video") {
    // Type changed away from video → a stale custom/Meet link no longer applies.
    data.meetLink = null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const updated = await prisma.meeting.update({
    where: { id: meeting.id },
    data,
  });

  // Notify everyone when something material changed. A reschedule/detail edit
  // sends an "updated" confirmation; a cancellation sends a cancellation notice.
  // Both go to host + invitee so calendars stay in sync. Best-effort.
  const justCancelled = data.status === "cancelled" && meeting.status !== "cancelled";
  if ((scheduleOrDetailsChanged && updated.status === "confirmed") || justCancelled) {
    const host = await prisma.user.findUnique({ where: { id: auth.userId }, select: { name: true, email: true } });
    const profile = await prisma.bookingProfile.findUnique({ where: { userId: auth.userId }, select: { timezone: true } });
    void sendMeetingConfirmations({
      meetingId: updated.id,
      organizationId: auth.organizationId,
      title: updated.title,
      startsAt,
      endsAt,
      timezone: profile?.timezone || "UTC",
      location: updated.location,
      meetingType: updated.meetingType,
      meetLink: updated.meetLink,
      hostName: host?.name || "Your host",
      hostEmail: host?.email || updated.inviteeEmail,
      inviteeName: updated.inviteeName,
      inviteeEmail: updated.inviteeEmail,
      notes: updated.notes,
      kind: justCancelled ? "cancelled" : "updated",
      // Keep the invitee's self-manage link/code on reschedules (not cancellations).
      manageUrl: !justCancelled && updated.manageToken ? meetingManageUrl(updated.manageToken) : undefined,
      bookingCode: !justCancelled ? updated.bookingCode ?? undefined : undefined,
    });

    // In-app notification for the host's own record.
    if (justCancelled) {
      void createNotification({
        type: "meeting_cancelled",
        title: "Meeting Cancelled",
        message: `"${updated.title}" with ${updated.inviteeName} has been cancelled.`,
        leadId: updated.leadId,
        organizationId: auth.organizationId,
        data: { meetingId: updated.id, cancelledBy: "host" },
      }).catch(() => {});
      void dispatchWebhookEvent(auth.organizationId, "meeting.cancelled", {
        meetingId: updated.id,
        title: updated.title,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        inviteeName: updated.inviteeName,
        inviteeEmail: updated.inviteeEmail,
        leadId: updated.leadId,
      });
      // Remove the mirrored Google Calendar event. Fire-and-forget.
      void removeMeetingCalendarEvent(updated.id);
    } else {
      void createNotification({
        type: "meeting_rescheduled",
        title: "Meeting Rescheduled",
        message: `"${updated.title}" with ${updated.inviteeName} moved to ${startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${startsAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`,
        leadId: updated.leadId,
        organizationId: auth.organizationId,
        data: { meetingId: updated.id, rescheduledBy: "host", startsAt: startsAt.toISOString() },
      }).catch(() => {});
      void dispatchWebhookEvent(auth.organizationId, "meeting.rescheduled", {
        meetingId: updated.id,
        title: updated.title,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        inviteeName: updated.inviteeName,
        inviteeEmail: updated.inviteeEmail,
        leadId: updated.leadId,
      });
      // Move/edit the mirrored Google Calendar event. Fire-and-forget.
      void patchMeetingCalendarEvent(updated.id);
    }
  }

  return NextResponse.json({ meeting: updated });
}

// DELETE /api/meetings/[id] — hard delete. Owner only.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const meeting = await prisma.meeting.findFirst({
    where: { id, organizationId: auth.organizationId, userId: auth.userId },
    select: { id: true },
  });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });

  // Remove the mirrored Google Calendar event first (it reads the row). Awaited
  // but best-effort — never throws, so a calendar error can't block the delete.
  await removeMeetingCalendarEvent(meeting.id);

  await prisma.meeting.delete({ where: { id: meeting.id } });
  return NextResponse.json({ success: true });
}
