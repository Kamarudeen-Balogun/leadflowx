/**
 * Minimal RFC 5545 iCalendar (.ics) generator for meeting invites. Produces a
 * single VEVENT with organizer + attendee so recipients can add it to their
 * calendar. Kept dependency-free.
 */

import { SITE_URL } from "./site";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Format a Date as a UTC iCal timestamp: YYYYMMDDTHHMMSSZ */
function toICalUTC(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** Escape text per RFC 5545 (commas, semicolons, backslashes, newlines). */
function escapeICal(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export interface MeetingICS {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: Date;
  endsAt: Date;
  organizerName: string;
  organizerEmail: string;
  attendeeName: string;
  attendeeEmail: string;
}

export function buildMeetingICS(m: MeetingICS): string {
  const host = (() => {
    try {
      return new URL(SITE_URL).hostname;
    } catch {
      return "leadflowx";
    }
  })();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LeadFlowX//Scheduling//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${m.id}@${host}`,
    `DTSTAMP:${toICalUTC(new Date())}`,
    `DTSTART:${toICalUTC(m.startsAt)}`,
    `DTEND:${toICalUTC(m.endsAt)}`,
    `SUMMARY:${escapeICal(m.title)}`,
    m.description ? `DESCRIPTION:${escapeICal(m.description)}` : null,
    m.location ? `LOCATION:${escapeICal(m.location)}` : null,
    `ORGANIZER;CN=${escapeICal(m.organizerName)}:mailto:${m.organizerEmail}`,
    `ATTENDEE;CN=${escapeICal(m.attendeeName)};RSVP=TRUE:mailto:${m.attendeeEmail}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  // RFC 5545 wants CRLF line endings.
  return lines.join("\r\n");
}
