import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { consumeCredits, CREDIT_COSTS } from "@/lib/credits";
import { overlapsAny } from "@/lib/scheduling";
import { sendMeetingConfirmations } from "@/lib/meeting-email";
import { allocateMeetingCodes, meetingManageUrl } from "@/lib/meeting-codes";
import { dispatchWebhookEvent } from "@/lib/outbound-webhooks";
import { getHostBusyTimes, pushMeetingToCalendar } from "@/lib/google-calendar";
import { sanitizeEmail, sanitizeName, sanitizeString, sanitizeUrl, checkRateLimit } from "@/lib/sanitize";

// Meeting delivery types the API accepts. Anything else falls back to "video".
const MEETING_TYPES = new Set(["video", "in_person", "phone"]);

// GET /api/meetings — list the current user's meetings (optionally by window).
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope"); // "upcoming" | "past" | null(all)
  const where: any = { organizationId: auth.organizationId, userId: auth.userId };
  const now = new Date();
  if (scope === "upcoming") {
    where.startsAt = { gte: now };
    where.status = { not: "cancelled" };
  }
  if (scope === "past") where.startsAt = { lt: now };

  const meetings = await prisma.meeting.findMany({
    where,
    orderBy: { startsAt: scope === "past" ? "desc" : "asc" },
    take: 200,
    include: { lead: { select: { id: true, name: true, email: true, company: true } } },
  });

  return NextResponse.json({ meetings });
}

// POST /api/meetings — host books a meeting from inside the app. Costs credits
// (once the subscription has lapsed). Validates the invitee, the time window,
// and rejects overlaps with the host's existing meetings.
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = checkRateLimit(`meeting_create_${auth.userId}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const title = sanitizeString(String(body.title || "")).slice(0, 200) || "Meeting";
  const notes = body.notes ? sanitizeString(String(body.notes)).slice(0, 2000) : null;
  const leadId = body.leadId ? String(body.leadId) : null;

  // Meeting type + where. For video, the host may paste a custom join link
  // (Zoom/Teams/etc.); with none, a Google Meet link is generated on push when a
  // calendar is connected. For in_person/phone, `location` holds the address/number.
  const meetingType = MEETING_TYPES.has(String(body.meetingType)) ? String(body.meetingType) : "video";
  const customMeetLink = body.meetLink ? sanitizeUrl(String(body.meetLink)).slice(0, 1000) : "";
  const rawLocation = body.location ? sanitizeString(String(body.location)).slice(0, 500) : "";
  // For video, `location` is just an optional label (e.g. "Zoom"); the link lives
  // in meetLink. For in_person/phone, `location` is the address/number.
  const location = rawLocation || null;
  const meetLink = meetingType === "video" && customMeetLink ? customMeetLink : null;

  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime())) {
    return NextResponse.json({ error: "Invalid start or end time" }, { status: 400 });
  }
  if (endsAt <= startsAt) {
    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
  }
  if (startsAt.getTime() < Date.now() - 60_000) {
    return NextResponse.json({ error: "Cannot book a meeting in the past" }, { status: 400 });
  }

  // Resolve invitee: prefer an owned lead, else explicit invitee fields.
  let inviteeName = body.inviteeName ? sanitizeName(String(body.inviteeName)) : "";
  let inviteeEmail = body.inviteeEmail ? sanitizeEmail(String(body.inviteeEmail)) : "";
  if (leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId: auth.organizationId },
      select: { name: true, email: true },
    });
    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    inviteeName = inviteeName || lead.name;
    inviteeEmail = inviteeEmail || lead.email;
  }
  if (!inviteeEmail) {
    return NextResponse.json({ error: "An invitee email is required" }, { status: 400 });
  }
  if (!inviteeName) inviteeName = inviteeEmail.split("@")[0];

  // Reject overlaps with the host's existing (non-cancelled) meetings.
  const dayPad = 24 * 60 * 60_000;
  const nearby = await prisma.meeting.findMany({
    where: {
      userId: auth.userId,
      status: { not: "cancelled" },
      startsAt: { gte: new Date(startsAt.getTime() - dayPad), lte: new Date(endsAt.getTime() + dayPad) },
    },
    select: { startsAt: true, endsAt: true },
  });
  // Include Google Calendar busy blocks in the overlap check (fail open).
  const busy = await getHostBusyTimes(
    auth.userId,
    new Date(startsAt.getTime() - dayPad).toISOString(),
    new Date(endsAt.getTime() + dayPad).toISOString(),
  );
  if (overlapsAny(startsAt, endsAt, busy.length ? nearby.concat(busy) : nearby)) {
    return NextResponse.json({ error: "This time overlaps another meeting on your calendar" }, { status: 409 });
  }

  // Charge credits (no-op while subscription active; admins skip entirely).
  if (auth.userRole !== "admin") {
    const charge = await consumeCredits(
      auth.organizationId,
      "SCHEDULE_MEETING",
      CREDIT_COSTS.SCHEDULE_MEETING,
      `Meeting: ${title}`,
    );
    if (!charge.success) {
      return NextResponse.json(
        { error: "Insufficient credits to schedule a meeting.", required: charge.required, available: charge.available },
        { status: 402 },
      );
    }
  }

  const codes = await allocateMeetingCodes();
  const meeting = await prisma.meeting.create({
    data: {
      organizationId: auth.organizationId,
      userId: auth.userId,
      leadId,
      inviteeName,
      inviteeEmail,
      title,
      notes,
      location,
      meetingType,
      meetLink,
      startsAt,
      endsAt,
      status: "confirmed",
      createdBy: "host",
      bookedAt: new Date(),
      manageToken: codes?.manageToken ?? null,
      bookingCode: codes?.bookingCode ?? null,
    },
  });

  const host = await prisma.user.findUnique({ where: { id: auth.userId }, select: { name: true, email: true } });
  const profile = await prisma.bookingProfile.findUnique({ where: { userId: auth.userId }, select: { timezone: true } });

  // Mirror to the host's Google Calendar FIRST (this is what generates the Google
  // Meet link for a video meeting), THEN send confirmations so the invite carries
  // the join link. Wrapped in a fire-and-forget task so the HTTP response isn't
  // blocked; every step fails open (push returns the existing/custom link or null).
  void (async () => {
    const effectiveMeetLink = (await pushMeetingToCalendar(meeting.id).catch(() => null)) || meetLink;
    await sendMeetingConfirmations({
      meetingId: meeting.id,
      organizationId: auth.organizationId,
      title,
      startsAt,
      endsAt,
      timezone: profile?.timezone || "UTC",
      location,
      meetingType,
      meetLink: effectiveMeetLink,
      hostName: host?.name || "Your host",
      hostEmail: host?.email || inviteeEmail,
      inviteeName,
      inviteeEmail,
      notes,
      manageUrl: codes ? meetingManageUrl(codes.manageToken) : undefined,
      bookingCode: codes?.bookingCode,
    });
  })();

  // Notify subscribed webhook endpoints (Zapier/Make/custom). Fire-and-forget.
  void dispatchWebhookEvent(auth.organizationId, "meeting.booked", {
    meetingId: meeting.id,
    title,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    location,
    meetingType,
    inviteeName,
    inviteeEmail,
    leadId,
    source: "host",
  });

  return NextResponse.json({ meeting }, { status: 201 });
}
