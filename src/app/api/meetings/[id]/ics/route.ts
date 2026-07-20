import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildMeetingICS } from "@/lib/ics";

/**
 * PUBLIC calendar download for a meeting. Intentionally unauthenticated: it's
 * linked from confirmation emails opened outside the app. Authorization is by
 * the meeting's unguessable cuid — no listing, only direct fetch by id. Only
 * non-cancelled meetings return a file.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const meeting = await prisma.meeting.findUnique({ where: { id } });
  if (!meeting || meeting.status === "cancelled") {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  const host = await prisma.user.findUnique({
    where: { id: meeting.userId },
    select: { name: true, email: true },
  });

  const ics = buildMeetingICS({
    id: meeting.id,
    title: meeting.title,
    description: meeting.notes,
    location: meeting.location,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    organizerName: host?.name || "Host",
    organizerEmail: host?.email || meeting.inviteeEmail,
    attendeeName: meeting.inviteeName,
    attendeeEmail: meeting.inviteeEmail,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="meeting-${meeting.id}.ics"`,
    },
  });
}
