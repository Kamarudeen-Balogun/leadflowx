import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, sanitizeEmail, sanitizeName, sanitizeString } from "@/lib/sanitize";
import { parseAvailability, generateSlotsForDay, isWithinAvailability, overlapsAny } from "@/lib/scheduling";
import { ingestLead } from "@/lib/lead-ingest";
import { sendMeetingConfirmations } from "@/lib/meeting-email";
import { allocateMeetingCodes, meetingManageUrl } from "@/lib/meeting-codes";
import { createNotification } from "@/lib/notifications";
import { dispatchWebhookEvent } from "@/lib/outbound-webhooks";
import { getHostBusyTimes, pushMeetingToCalendar } from "@/lib/google-calendar";

/**
 * PUBLIC booking endpoint. Like the lead-capture form, this is intentionally
 * UNAUTHENTICATED — anonymous leads hit it to see open slots (GET) and to book
 * one (POST). It is hardened the same way: per-IP + per-profile rate limits, an
 * active profile requirement, server-side validation of the requested time
 * against the availability template AND existing meetings, and delegation to
 * ingestLead so the booker is captured as a lead. Self-booking never costs the
 * host credits.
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

// How far ahead the public page can browse for slots.
const MAX_DAYS_AHEAD = 60;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// GET /api/book/[slug]?days=14 — return the profile summary + open slots grouped by day.
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = getClientIp(request);
  if (!checkRateLimit(`book_get_ip_${ip}`, 60, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: CORS_HEADERS });
  }

  const profile = await prisma.bookingProfile.findUnique({ where: { slug } });
  if (!profile || !profile.isActive) {
    return NextResponse.json({ error: "This booking page is not available." }, { status: 404, headers: CORS_HEADERS });
  }

  const rules = parseAvailability(profile.availability);
  const { searchParams } = new URL(request.url);
  const days = Math.min(Math.max(parseInt(searchParams.get("days") || "14", 10) || 14, 1), MAX_DAYS_AHEAD);

  const now = new Date();
  const rangeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const rangeEnd = new Date(rangeStart.getTime() + (days + 1) * 24 * 60 * 60_000);

  // Existing meetings in range, for conflict removal.
  const existing = await prisma.meeting.findMany({
    where: {
      userId: profile.userId,
      status: { not: "cancelled" },
      startsAt: { gte: new Date(rangeStart.getTime() - 24 * 60 * 60_000), lte: rangeEnd },
    },
    select: { startsAt: true, endsAt: true },
  });

  // Busy-block: subtract the host's Google Calendar busy intervals so they can't
  // be double-booked. FAIL OPEN — getHostBusyTimes swallows every error and
  // returns [], so a calendar/token outage never blanks the booking page.
  const busy = await getHostBusyTimes(
    profile.userId,
    rangeStart.toISOString(),
    rangeEnd.toISOString(),
  );
  const existingWithBusy = busy.length ? existing.concat(busy) : existing;

  const slotsByDay: { date: string; slots: { start: string; end: string }[] }[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(rangeStart.getTime() + i * 24 * 60 * 60_000);
    const slots = generateSlotsForDay({
      date: day,
      rules,
      slotMinutes: profile.slotMinutes,
      bufferMinutes: profile.bufferMinutes,
      existing: existingWithBusy,
      now,
    });
    if (slots.length) {
      slotsByDay.push({ date: day.toISOString().slice(0, 10), slots });
    }
  }

  return NextResponse.json(
    {
      profile: {
        title: profile.title,
        description: profile.description,
        timezone: profile.timezone,
        slotMinutes: profile.slotMinutes,
        meetingType: profile.meetingType,
        // Only reveal a physical location for non-video meetings.
        meetingLocation: profile.meetingType === "video" ? null : profile.meetingLocation,
        hasAvailability: rules.length > 0,
      },
      days: slotsByDay,
    },
    { headers: CORS_HEADERS },
  );
}

// POST /api/book/[slug] — self-book a slot.
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = getClientIp(request);
  if (!checkRateLimit(`book_post_ip_${ip}`, 8, 60_000).allowed) {
    return NextResponse.json({ error: "Too many booking attempts. Try again shortly." }, { status: 429, headers: CORS_HEADERS });
  }

  const profile = await prisma.bookingProfile.findUnique({ where: { slug } });
  if (!profile || !profile.isActive) {
    return NextResponse.json({ error: "This booking page is not available." }, { status: 404, headers: CORS_HEADERS });
  }
  if (!checkRateLimit(`book_post_profile_${profile.id}`, 30, 60_000).allowed) {
    return NextResponse.json({ error: "This page is receiving too many bookings right now." }, { status: 429, headers: CORS_HEADERS });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400, headers: CORS_HEADERS });
  }

  const name = sanitizeName(String(body.name || ""));
  const email = sanitizeEmail(String(body.email || ""));
  const notes = body.notes ? sanitizeString(String(body.notes)).slice(0, 1000) : null;
  if (!email) {
    return NextResponse.json({ error: "A valid email is required." }, { status: 400, headers: CORS_HEADERS });
  }

  // Per-email throttle. IP limits alone don't stop someone rotating IPs (or
  // behind a shared NAT) from booking the same host over and over — each booking
  // fires a confirmation from the HOST'S OWN email account, so a flood torches
  // their sender reputation and lands them in spam. Cap a single address to a
  // few bookings per hour on this profile.
  const emailKey = email.toLowerCase();
  if (!checkRateLimit(`book_post_email_${profile.id}_${emailKey}`, 3, 60 * 60_000).allowed) {
    return NextResponse.json(
      { error: "You've booked several times recently. Please wait a bit before booking again." },
      { status: 429, headers: CORS_HEADERS },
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

  // The requested slot must fall within the availability template...
  const rules = parseAvailability(profile.availability);
  if (rules.length === 0 || !isWithinAvailability(startsAt, endsAt, rules)) {
    return NextResponse.json({ error: "That time isn't available." }, { status: 409, headers: CORS_HEADERS });
  }

  // ...and must not collide with an existing meeting (buffer-padded).
  const bufferMs = profile.bufferMinutes * 60_000;
  const dayPad = 24 * 60 * 60_000;
  const nearby = await prisma.meeting.findMany({
    where: {
      userId: profile.userId,
      status: { not: "cancelled" },
      startsAt: { gte: new Date(startsAt.getTime() - dayPad), lte: new Date(endsAt.getTime() + dayPad) },
    },
    select: { startsAt: true, endsAt: true },
  });
  // Also honor Google Calendar busy blocks (fail open: ignore on any error).
  const busy = await getHostBusyTimes(
    profile.userId,
    new Date(startsAt.getTime() - dayPad).toISOString(),
    new Date(endsAt.getTime() + dayPad).toISOString(),
  );
  if (overlapsAny(startsAt, endsAt, busy.length ? nearby.concat(busy) : nearby, bufferMs)) {
    return NextResponse.json({ error: "Sorry, that slot was just taken. Please pick another." }, { status: 409, headers: CORS_HEADERS });
  }

  // One upcoming meeting per booker per host. Blocks the common abuse pattern of
  // the same person booking many future slots (each of which would email the
  // host and the booker). They must cancel/attend the existing one first.
  const existingUpcoming = await prisma.meeting.findFirst({
    where: {
      userId: profile.userId,
      inviteeEmail: email,
      status: "confirmed",
      startsAt: { gte: new Date() },
    },
    select: { id: true },
  });
  if (existingUpcoming) {
    return NextResponse.json(
      { error: "You already have an upcoming meeting booked. Please cancel it before booking another time." },
      { status: 409, headers: CORS_HEADERS },
    );
  }

  // Capture the booker as a lead (dedupes by email within the org).
  const inviteeName = name || email.split("@")[0];
  let leadId: string | null = null;
  try {
    const result = await ingestLead(
      { name: inviteeName, email, notes: notes || undefined },
      {
        organizationId: profile.organizationId,
        defaultSource: "WEB_FORM",
        allowedSources: ["WEB_FORM"],
        requireName: false,
        defaultName: "Booking Visitor",
        validateCampaign: false,
        newLeadNotificationType: "lead_imported",
      },
    );
    if (result.ok) {
      if (result.status === "created" || result.status === "merged") leadId = result.leadId;
      else if (result.status === "duplicate_rejected") leadId = result.matchedLeadId;
    }
  } catch (e) {
    console.error("[book] lead ingest failed (continuing):", (e as Error)?.message);
  }

  const title = profile.title || "Meeting";
  // The meeting type + physical location come from the host's booking profile
  // (the invitee doesn't choose). Video meetings get a Google Meet link generated
  // on push when the host has a calendar connected.
  const meetingType = ["video", "in_person", "phone"].includes(profile.meetingType)
    ? profile.meetingType
    : "video";
  const meetingLocation = meetingType === "video" ? null : profile.meetingLocation || null;
  const codes = await allocateMeetingCodes();
  const meeting = await prisma.meeting.create({
    data: {
      organizationId: profile.organizationId,
      userId: profile.userId,
      bookingProfileId: profile.id,
      leadId,
      inviteeName,
      inviteeEmail: email,
      title,
      notes,
      location: meetingLocation,
      meetingType,
      startsAt,
      endsAt,
      status: "confirmed",
      createdBy: "invitee",
      bookedAt: new Date(),
      manageToken: codes?.manageToken ?? null,
      bookingCode: codes?.bookingCode ?? null,
    },
  });

  const host = await prisma.user.findUnique({ where: { id: profile.userId }, select: { name: true, email: true } });
  // Push to the host's calendar first (generates the Meet link for a video
  // meeting), then email the invitee with the join link. Fire-and-forget so the
  // booking response isn't blocked; fails open to no-link.
  void (async () => {
    const effectiveMeetLink = await pushMeetingToCalendar(meeting.id).catch(() => null);
    await sendMeetingConfirmations({
      meetingId: meeting.id,
      organizationId: profile.organizationId,
      title,
      startsAt,
      endsAt,
      timezone: profile.timezone,
      location: meetingLocation,
      meetingType,
      meetLink: effectiveMeetLink,
      hostName: host?.name || "Your host",
      hostEmail: host?.email || email,
      inviteeName,
      inviteeEmail: email,
      notes,
      manageUrl: codes ? meetingManageUrl(codes.manageToken) : undefined,
      bookingCode: codes?.bookingCode,
    });
  })();

  // In-app notification so the host sees the booking in their notification panel.
  void createNotification({
    type: "meeting_booked",
    title: "New Booking",
    message: `${inviteeName} booked "${title}" for ${startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${startsAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`,
    leadId,
    organizationId: profile.organizationId,
    data: { meetingId: meeting.id, inviteeName, inviteeEmail: email, startsAt: startsAt.toISOString() },
  }).catch(() => {});

  // Notify subscribed webhook endpoints (Zapier/Make/custom). Fire-and-forget.
  void dispatchWebhookEvent(profile.organizationId, "meeting.booked", {
    meetingId: meeting.id,
    title,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    location: meetingLocation,
    meetingType,
    inviteeName,
    inviteeEmail: email,
    leadId,
    source: "public",
  });

  // (The calendar push + Meet-link generation happens in the push→email IIFE
  // above, so the confirmation email carries the join link — no separate push here.)

  return NextResponse.json(
    { success: true, meetingId: meeting.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() },
    { status: 201, headers: CORS_HEADERS },
  );
}
