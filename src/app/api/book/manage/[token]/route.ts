import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/sanitize";
import {
  parseAvailability,
  generateSlotsForDay,
  isWithinAvailability,
  overlapsAny,
} from "@/lib/scheduling";
import { sendMeetingConfirmations } from "@/lib/meeting-email";
import { meetingManageUrl } from "@/lib/meeting-codes";
import { createNotification } from "@/lib/notifications";

/**
 * PUBLIC self-service management for a single booking, authorized by the secret
 * `manageToken` in the URL (no login). The booking link at /book/<slug> is
 * guessable, so booking management is gated on this unguessable token rather
 * than the meeting id. Rate-limited to blunt token-guessing and email floods.
 *
 * GET  — view the booking + (for reschedule) the host's open slots.
 * POST — { action: "cancel" } or { action: "reschedule", startsAt }.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

const MAX_DAYS_AHEAD = 60;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

async function loadMeeting(token: string) {
  if (!token || token.length < 16 || token.length > 128) return null;
  return prisma.meeting.findUnique({ where: { manageToken: token } });
}

// Shared shape returned to the public manage page.
function serialize(m: NonNullable<Awaited<ReturnType<typeof loadMeeting>>>) {
  return {
    title: m.title,
    startsAt: m.startsAt.toISOString(),
    endsAt: m.endsAt.toISOString(),
    location: m.location,
    notes: m.notes,
    inviteeName: m.inviteeName,
    status: m.status,
    bookingCode: m.bookingCode,
  };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = getClientIp(request);
  // Tight limit: this is the token-guessing surface.
  if (!checkRateLimit(`manage_get_ip_${ip}`, 30, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: CORS_HEADERS });
  }

  const meeting = await loadMeeting(token);
  if (!meeting) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404, headers: CORS_HEADERS });
  }

  const profile = meeting.bookingProfileId
    ? await prisma.bookingProfile.findUnique({ where: { id: meeting.bookingProfileId } })
    : await prisma.bookingProfile.findUnique({ where: { userId: meeting.userId } });

  // Open slots for rescheduling (only if the host still has a public profile).
  const days: { date: string; slots: { start: string; end: string }[] }[] = [];
  if (profile && profile.isActive && meeting.status === "confirmed") {
    const rules = parseAvailability(profile.availability);
    if (rules.length > 0) {
      const existing = await prisma.meeting.findMany({
        where: {
          userId: profile.userId,
          status: { not: "cancelled" },
          id: { not: meeting.id }, // its own slot is free to keep
          startsAt: { gte: new Date() },
        },
        select: { startsAt: true, endsAt: true },
      });
      const now = new Date();
      for (let i = 0; i < MAX_DAYS_AHEAD; i++) {
        const date = new Date(now.getTime() + i * 24 * 60 * 60_000);
        const slots = generateSlotsForDay({
          date,
          rules,
          slotMinutes: profile.slotMinutes,
          bufferMinutes: profile.bufferMinutes,
          existing,
        });
        if (slots.length > 0) days.push({ date: date.toISOString().slice(0, 10), slots });
      }
    }
  }

  return NextResponse.json(
    {
      meeting: serialize(meeting),
      timezone: profile?.timezone || "UTC",
      slotMinutes: profile?.slotMinutes ?? Math.round((meeting.endsAt.getTime() - meeting.startsAt.getTime()) / 60000),
      canReschedule: !!profile?.isActive,
      days,
    },
    { headers: CORS_HEADERS },
  );
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ip = getClientIp(request);
  if (!checkRateLimit(`manage_post_ip_${ip}`, 10, 60 * 60_000).allowed) {
    return NextResponse.json(
      { error: "Too many changes recently. Please wait a bit and try again." },
      { status: 429, headers: CORS_HEADERS },
    );
  }

  const meeting = await loadMeeting(token);
  if (!meeting) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404, headers: CORS_HEADERS });
  }
  if (meeting.status !== "confirmed") {
    return NextResponse.json(
      { error: "This booking can no longer be changed." },
      { status: 409, headers: CORS_HEADERS },
    );
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body.action || "");

  const host = await prisma.user.findUnique({ where: { id: meeting.userId }, select: { name: true, email: true } });
  const profile = meeting.bookingProfileId
    ? await prisma.bookingProfile.findUnique({ where: { id: meeting.bookingProfileId } })
    : await prisma.bookingProfile.findUnique({ where: { userId: meeting.userId } });
  const timezone = profile?.timezone || "UTC";

  // ── Cancel ──────────────────────────────────────────────────────────────
  if (action === "cancel") {
    const updated = await prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    void sendMeetingConfirmations({
      meetingId: updated.id,
      organizationId: updated.organizationId,
      title: updated.title,
      startsAt: updated.startsAt,
      endsAt: updated.endsAt,
      timezone,
      location: updated.location,
      hostName: host?.name || "Your host",
      hostEmail: host?.email || updated.inviteeEmail,
      inviteeName: updated.inviteeName,
      inviteeEmail: updated.inviteeEmail,
      notes: updated.notes,
      kind: "cancelled",
    });

    void createNotification({
      type: "meeting_cancelled",
      title: "Meeting Cancelled",
      message: `${updated.inviteeName} cancelled "${updated.title}" (was ${updated.startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}).`,
      leadId: updated.leadId,
      organizationId: updated.organizationId,
      data: { meetingId: updated.id, inviteeName: updated.inviteeName, cancelledBy: "invitee" },
    }).catch(() => {});

    return NextResponse.json({ success: true, status: "cancelled" }, { headers: CORS_HEADERS });
  }

  // ── Reschedule ──────────────────────────────────────────────────────────
  if (action === "reschedule") {
    if (!profile || !profile.isActive) {
      return NextResponse.json(
        { error: "Rescheduling isn't available for this booking. You can cancel and rebook instead." },
        { status: 409, headers: CORS_HEADERS },
      );
    }
    const startsAt = new Date(body.startsAt);
    if (isNaN(startsAt.getTime())) {
      return NextResponse.json({ error: "Invalid time slot." }, { status: 400, headers: CORS_HEADERS });
    }
    const endsAt = new Date(startsAt.getTime() + profile.slotMinutes * 60_000);
    if (startsAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "That time has already passed." }, { status: 400, headers: CORS_HEADERS });
    }

    const rules = parseAvailability(profile.availability);
    if (rules.length === 0 || !isWithinAvailability(startsAt, endsAt, rules)) {
      return NextResponse.json({ error: "That time isn't available." }, { status: 409, headers: CORS_HEADERS });
    }

    const bufferMs = profile.bufferMinutes * 60_000;
    const dayPad = 24 * 60 * 60_000;
    const nearby = await prisma.meeting.findMany({
      where: {
        userId: profile.userId,
        status: { not: "cancelled" },
        id: { not: meeting.id },
        startsAt: { gte: new Date(startsAt.getTime() - dayPad), lte: new Date(endsAt.getTime() + dayPad) },
      },
      select: { startsAt: true, endsAt: true },
    });
    if (overlapsAny(startsAt, endsAt, nearby, bufferMs)) {
      return NextResponse.json(
        { error: "Sorry, that slot was just taken. Please pick another." },
        { status: 409, headers: CORS_HEADERS },
      );
    }

    const updated = await prisma.meeting.update({
      where: { id: meeting.id },
      data: { startsAt, endsAt, rescheduledAt: new Date() },
    });
    void sendMeetingConfirmations({
      meetingId: updated.id,
      organizationId: updated.organizationId,
      title: updated.title,
      startsAt,
      endsAt,
      timezone,
      location: updated.location,
      hostName: host?.name || "Your host",
      hostEmail: host?.email || updated.inviteeEmail,
      inviteeName: updated.inviteeName,
      inviteeEmail: updated.inviteeEmail,
      notes: updated.notes,
      kind: "updated",
      manageUrl: updated.manageToken ? meetingManageUrl(updated.manageToken) : undefined,
      bookingCode: updated.bookingCode ?? undefined,
    });

    void createNotification({
      type: "meeting_rescheduled",
      title: "Meeting Rescheduled",
      message: `${updated.inviteeName} rescheduled "${updated.title}" to ${startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${startsAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`,
      leadId: updated.leadId,
      organizationId: updated.organizationId,
      data: { meetingId: updated.id, inviteeName: updated.inviteeName, rescheduledBy: "invitee", startsAt: startsAt.toISOString() },
    }).catch(() => {});

    return NextResponse.json(
      { success: true, status: "confirmed", startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() },
      { headers: CORS_HEADERS },
    );
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: CORS_HEADERS });
}
