/**
 * Scheduling helpers: availability template parsing, open-slot generation, and
 * conflict detection. All times are handled in UTC; the booking profile's
 * `timezone` is used only for display/labeling on the client.
 */

import { randomBytes } from "crypto";

/**
 * A long, URL-safe secret embedded in the public manage link. Anyone with this
 * token can manage the booking, so it must be unguessable (not derived from any
 * public value like the invitee name).
 */
export function generateManageToken(): string {
  return randomBytes(24).toString("base64url");
}

/**
 * A short, human-friendly booking code the invitee can read from their email and
 * type to find their booking. Avoids ambiguous characters (0/O, 1/I). Format:
 * XXXX-XXXX. Callers must ensure uniqueness against existing rows.
 */
export function generateBookingCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += alphabet[bytes[i] % alphabet.length];
    if (i === 3) out += "-";
  }
  return out;
}

export interface AvailabilityRule {
  day: number; // 0 = Sunday ... 6 = Saturday
  start: string; // "HH:MM" 24h
  end: string; // "HH:MM" 24h
}

export interface TimeSlot {
  start: string; // ISO UTC
  end: string; // ISO UTC
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Parse & validate the JSON availability template stored on a BookingProfile. */
export function parseAvailability(json: string | null | undefined): AvailabilityRule[] {
  if (!json) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const rules: AvailabilityRule[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const day = (r as any).day;
    const start = (r as any).start;
    const end = (r as any).end;
    if (typeof day !== "number" || day < 0 || day > 6) continue;
    if (typeof start !== "string" || !HHMM.test(start)) continue;
    if (typeof end !== "string" || !HHMM.test(end)) continue;
    if (toMinutes(start) >= toMinutes(end)) continue;
    rules.push({ day, start, end });
  }
  return rules;
}

export function isValidAvailability(rules: unknown): rules is AvailabilityRule[] {
  if (!Array.isArray(rules)) return false;
  return rules.every(
    (r) =>
      r &&
      typeof r === "object" &&
      typeof (r as any).day === "number" &&
      (r as any).day >= 0 &&
      (r as any).day <= 6 &&
      typeof (r as any).start === "string" &&
      HHMM.test((r as any).start) &&
      typeof (r as any).end === "string" &&
      HHMM.test((r as any).end) &&
      toMinutes((r as any).start) < toMinutes((r as any).end),
  );
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Generate bookable slots for a single UTC day given the weekly availability
 * template, slot length, buffer, and existing meetings. Slots that overlap an
 * existing meeting (padded by the buffer) or fall in the past are dropped.
 *
 * NOTE: rule start/end are interpreted as UTC wall-clock for simplicity — the
 * profile timezone is surfaced to the client so the host sets hours knowingly.
 */
export function generateSlotsForDay(params: {
  date: Date; // any instant within the target UTC day
  rules: AvailabilityRule[];
  slotMinutes: number;
  bufferMinutes: number;
  existing: { startsAt: Date; endsAt: Date }[];
  now?: Date;
}): TimeSlot[] {
  const { rules, slotMinutes, bufferMinutes, existing } = params;
  const now = params.now ?? new Date();
  const slotMs = Math.max(5, slotMinutes) * 60_000;
  const bufferMs = Math.max(0, bufferMinutes) * 60_000;

  const dayStart = new Date(
    Date.UTC(params.date.getUTCFullYear(), params.date.getUTCMonth(), params.date.getUTCDate()),
  );
  const weekday = dayStart.getUTCDay();
  const dayRules = rules.filter((r) => r.day === weekday);
  if (dayRules.length === 0) return [];

  const slots: TimeSlot[] = [];
  for (const rule of dayRules) {
    const windowStart = new Date(dayStart.getTime() + toMinutes(rule.start) * 60_000);
    const windowEnd = new Date(dayStart.getTime() + toMinutes(rule.end) * 60_000);

    for (let t = windowStart.getTime(); t + slotMs <= windowEnd.getTime(); t += slotMs) {
      const slotStart = new Date(t);
      const slotEnd = new Date(t + slotMs);
      if (slotStart.getTime() <= now.getTime()) continue; // no past slots
      if (overlapsAny(slotStart, slotEnd, existing, bufferMs)) continue;
      slots.push({ start: slotStart.toISOString(), end: slotEnd.toISOString() });
    }
  }
  return slots;
}

/** True if [start,end) overlaps any existing meeting, padded by buffer on both sides. */
export function overlapsAny(
  start: Date,
  end: Date,
  existing: { startsAt: Date; endsAt: Date }[],
  bufferMs = 0,
): boolean {
  const s = start.getTime();
  const e = end.getTime();
  return existing.some((m) => {
    const ms = m.startsAt.getTime() - bufferMs;
    const me = m.endsAt.getTime() + bufferMs;
    return s < me && e > ms;
  });
}

/** Does a requested [start,end) fall entirely within an availability window? */
export function isWithinAvailability(
  start: Date,
  end: Date,
  rules: AvailabilityRule[],
): boolean {
  const dayStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const weekday = start.getUTCDay();
  // The slot must not span across midnight into a different rule day.
  if (end.getTime() - start.getTime() > 24 * 60 * 60_000) return false;
  const startMin = (start.getTime() - dayStart.getTime()) / 60_000;
  const endMin = (end.getTime() - dayStart.getTime()) / 60_000;
  return rules
    .filter((r) => r.day === weekday)
    .some((r) => startMin >= toMinutes(r.start) && endMin <= toMinutes(r.end));
}
