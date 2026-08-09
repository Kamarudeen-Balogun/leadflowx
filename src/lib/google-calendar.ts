import { prisma } from './prisma';
import { encrypt, decrypt } from './encryption';

/**
 * Google Calendar integration (Phase 4) — push + busy-block.
 *
 * Mirrors the token lifecycle of `src/lib/gmail-oauth.ts` but targets a specific
 * HOST USER (a CalendarAccount row keyed on userId), not org-wide send infra.
 * Reuses the same GOOGLE_CLIENT_ID/SECRET; only the redirect URI and scopes
 * differ. Everything here is best-effort: a calendar/token outage must NEVER
 * block or deny a booking, so the fire-and-forget wrappers swallow all errors
 * and the busy-block readers fail OPEN (no busy times ⇒ slots still render).
 */

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const DEFAULT_REDIRECT_URI =
  process.env.GOOGLE_CALENDAR_REDIRECT_URI || 'http://localhost:3000/api/auth/calendar/callback';

// A single scope: calendar.events grants create/patch/delete AND read (list) of
// events, which is all we need. Busy-block reads the host's events via
// events.list rather than freeBusy.query, so we DON'T request calendar.freebusy
// — that scope is often unavailable on the consent screen and needs no separate
// grant here. Narrowest footprint that does the job.
const SCOPES = ['https://www.googleapis.com/auth/calendar.events'].join(' ');

/** True when the platform has Google OAuth credentials configured at all. */
export function isCalendarConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
}

export function getCalendarRedirectUri(requestOrigin?: string): string {
  if (requestOrigin) return `${requestOrigin}/api/auth/calendar/callback`;
  return DEFAULT_REDIRECT_URI;
}

// State carries BOTH the org and the host user so the callback can attribute the
// connected calendar to the right person. base64url so it survives the redirect
// untouched; it's not a secret (Google echoes it back) but we still validate
// shape on the way in.
export function encodeCalendarState(organizationId: string, userId: string): string {
  return Buffer.from(JSON.stringify({ o: organizationId, u: userId }), 'utf-8').toString('base64url');
}

export function decodeCalendarState(state: string): { organizationId: string; userId: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(state, 'base64url').toString('utf-8'));
    if (parsed && typeof parsed.o === 'string' && typeof parsed.u === 'string') {
      return { organizationId: parsed.o, userId: parsed.u };
    }
  } catch {
    /* fall through */
  }
  return null;
}

export function getCalendarAuthUrl(organizationId: string, userId: string, requestOrigin?: string): string {
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: getCalendarRedirectUri(requestOrigin),
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent', // force a refresh_token every time
    state: encodeCalendarState(organizationId, userId),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForCalendarTokens(
  code: string,
  redirectUri?: string,
): Promise<{ access_token: string; refresh_token: string; expiry_date: number; email: string }> {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri || DEFAULT_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenResponse.ok) {
    const error = await tokenResponse.json().catch(() => ({}));
    throw new Error(`Token exchange failed: ${error.error_description || error.error || 'unknown'}`);
  }

  const tokens = await tokenResponse.json();

  // Resolve the connected account's email from the OpenID userinfo endpoint.
  // (We don't request Gmail scopes here, so the Gmail profile endpoint is out.)
  let email = '';
  try {
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (infoRes.ok) {
      const info = await infoRes.json();
      email = info.email || '';
    }
  } catch {
    /* email is nice-to-have, not required */
  }

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date || Date.now() + (tokens.expires_in || 3600) * 1000,
    email,
  };
}

async function refreshCalendarAccessToken(refreshToken: string): Promise<string> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(`Token refresh failed: ${error.error_description || error.error || 'unknown'}`);
  }

  const tokens = await response.json();
  return tokens.access_token;
}

/**
 * Return a valid access token for the host's calendar account, refreshing if
 * needed (60s buffer, same as Gmail). On refresh failure the account is marked
 * inactive so we stop hammering a revoked grant, and the error propagates to the
 * caller (which is always best-effort and swallows it).
 */
export async function getValidCalendarAccessToken(accountId: string): Promise<string> {
  const account = await prisma.calendarAccount.findUnique({ where: { id: accountId } });
  if (!account || !account.oauthRefreshToken) {
    throw new Error('No calendar OAuth tokens for this account');
  }

  if (account.oauthTokenExpiry && account.oauthTokenExpiry.getTime() > Date.now() + 60_000) {
    if (!account.oauthToken) throw new Error('No calendar access token found');
    return decrypt(account.oauthToken);
  }

  try {
    const refreshToken = decrypt(account.oauthRefreshToken);
    const newAccessToken = await refreshCalendarAccessToken(refreshToken);
    await prisma.calendarAccount.update({
      where: { id: accountId },
      data: {
        oauthToken: encrypt(newAccessToken),
        oauthTokenExpiry: new Date(Date.now() + 3600 * 1000),
      },
    });
    return newAccessToken;
  } catch (err) {
    // Grant likely revoked. Deactivate so busy-block/push short-circuit instead
    // of retrying every request; the user can reconnect from Integrations.
    await prisma.calendarAccount
      .update({ where: { id: accountId }, data: { isActive: false } })
      .catch(() => {});
    throw err;
  }
}

// ── Calendar operations ──────────────────────────────────────────────────────

interface CreateEventInput {
  summary: string;
  description?: string | null;
  location?: string | null;
  startISO: string;
  endISO: string;
  timezone?: string;
  attendeeEmail?: string | null;
  attendeeName?: string | null;
  withMeet?: boolean;
}

interface CreatedEvent {
  externalEventId: string;
  externalCalendarId: string;
  meetLink: string | null;
}

function eventBody(input: CreateEventInput) {
  const body: Record<string, unknown> = {
    summary: input.summary,
    description: input.description || undefined,
    location: input.location || undefined,
    start: { dateTime: input.startISO, timeZone: input.timezone || 'UTC' },
    end: { dateTime: input.endISO, timeZone: input.timezone || 'UTC' },
  };
  if (input.attendeeEmail) {
    body.attendees = [{ email: input.attendeeEmail, displayName: input.attendeeName || undefined }];
  }
  if (input.withMeet) {
    body.conferenceData = {
      createRequest: {
        // Deterministic-ish request id: Google only requires uniqueness per
        // event; the caller passes a unique meeting id upstream.
        requestId: `leadflowx-${input.startISO}-${input.attendeeEmail || 'host'}`.slice(0, 64),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }
  return body;
}

function extractMeetLink(event: any): string | null {
  const entryPoints = event?.conferenceData?.entryPoints;
  if (Array.isArray(entryPoints)) {
    const video = entryPoints.find((e: any) => e.entryPointType === 'video');
    if (video?.uri) return video.uri;
  }
  return event?.hangoutLink || null;
}

export async function createCalendarEvent(accountId: string, calendarId: string, input: CreateEventInput): Promise<CreatedEvent> {
  const accessToken = await getValidCalendarAccessToken(accountId);
  const withMeet = input.withMeet !== false;
  const url =
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events` +
    `?conferenceDataVersion=1&sendUpdates=none`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(eventBody({ ...input, withMeet })),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Calendar create failed: ${error.error?.message || res.status}`);
  }
  const event = await res.json();
  return {
    externalEventId: event.id,
    externalCalendarId: calendarId,
    meetLink: extractMeetLink(event),
  };
}

export async function updateCalendarEvent(
  accountId: string,
  calendarId: string,
  eventId: string,
  input: CreateEventInput,
): Promise<CreatedEvent> {
  const accessToken = await getValidCalendarAccessToken(accountId);
  const url =
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}` +
    `?conferenceDataVersion=1&sendUpdates=none`;

  // PATCH so we only touch the fields we send; don't re-request a Meet link on
  // update (it already exists), so omit conferenceData here.
  const { withMeet: _ignore, ...rest } = input;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(eventBody({ ...rest, withMeet: false })),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Calendar update failed: ${error.error?.message || res.status}`);
  }
  const event = await res.json();
  return {
    externalEventId: event.id,
    externalCalendarId: calendarId,
    meetLink: extractMeetLink(event),
  };
}

export async function deleteCalendarEvent(accountId: string, calendarId: string, eventId: string): Promise<void> {
  const accessToken = await getValidCalendarAccessToken(accountId);
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  // 404/410 mean the event is already gone — that's the desired end state.
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Calendar delete failed: ${error.error?.message || res.status}`);
  }
}

/**
 * Busy intervals for a host between two instants. Returns [] on ANY error so
 * callers fail open. Shaped as { startsAt, endsAt } to drop straight into the
 * scheduling `existing` array.
 *
 * Uses events.list (covered by the calendar.events scope) instead of
 * freeBusy.query (which would need calendar.freebusy). We expand recurring
 * events (singleEvents), skip events the user marked "free" (transparency), and
 * skip all-day events (which have `date` not `dateTime` — treating a whole day
 * as busy would wipe the booking page).
 */
export async function getBusyTimes(
  accountId: string,
  calendarId: string,
  timeMinISO: string,
  timeMaxISO: string,
): Promise<{ startsAt: Date; endsAt: Date }[]> {
  try {
    const accessToken = await getValidCalendarAccessToken(accountId);
    const params = new URLSearchParams({
      timeMin: timeMinISO,
      timeMax: timeMaxISO,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      // Only fields we need — keeps the response small.
      fields: 'items(start,end,status,transparency)',
    });
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!res.ok) return [];
    const data = await res.json();
    const items = data?.items;
    if (!Array.isArray(items)) return [];
    return items
      .filter((e: any) => e?.status !== 'cancelled' && e?.transparency !== 'transparent')
      // Timed events only (dateTime); all-day events use `date` — ignore them.
      .filter((e: any) => e?.start?.dateTime && e?.end?.dateTime)
      .map((e: any) => ({ startsAt: new Date(e.start.dateTime), endsAt: new Date(e.end.dateTime) }))
      .filter((b: { startsAt: Date; endsAt: Date }) => !isNaN(b.startsAt.getTime()) && !isNaN(b.endsAt.getTime()));
  } catch {
    return [];
  }
}

// ── Fire-and-forget wrappers (never throw, best-effort persistence) ──────────

/** The active Google calendar account for a host, or null. */
export async function getActiveCalendarAccount(userId: string) {
  return prisma.calendarAccount.findFirst({
    where: { userId, provider: 'google', isActive: true },
  });
}

/**
 * Busy times for a host over a window, using their connected calendar. Returns
 * [] when no account / not configured / any error — the caller then renders the
 * full template (fail open). Safe to await inline in the booking GET.
 */
export async function getHostBusyTimes(userId: string, timeMinISO: string, timeMaxISO: string) {
  if (!isCalendarConfigured()) return [];
  const account = await getActiveCalendarAccount(userId).catch(() => null);
  if (!account) return [];
  return getBusyTimes(account.id, account.externalId || 'primary', timeMinISO, timeMaxISO);
}

/**
 * Push a freshly-created meeting to the host's calendar and store the ids.
 * Returns the effective join link (auto-generated Google Meet, or the custom
 * link the host already set), or null. Callers that need the link in the
 * confirmation email should AWAIT this for video meetings before sending.
 *
 * A Google Meet link is auto-generated ONLY for a video meeting with no custom
 * link. A custom link (Zoom/Teams/etc.) is preserved and shown as the event's
 * location; in-person/phone put their address/number there instead.
 */
export async function pushMeetingToCalendar(meetingId: string): Promise<string | null> {
  try {
    if (!isCalendarConfigured()) return null;
    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
    if (!meeting) return null;
    const account = await getActiveCalendarAccount(meeting.userId);
    if (!account) return meeting.meetLink ?? null;

    const profile = await prisma.bookingProfile
      .findUnique({ where: { userId: meeting.userId }, select: { timezone: true } })
      .catch(() => null);

    const isVideo = meeting.meetingType === 'video';
    const hasCustomLink = Boolean(meeting.meetLink);
    // Only ask Google to mint a Meet link for a video meeting without one.
    const withMeet = isVideo && !hasCustomLink;
    // The event's own location: a clickable custom video URL, or the physical
    // address / phone for in-person / phone meetings. Auto-Meet needs no location.
    const eventLocation = isVideo ? (hasCustomLink ? meeting.meetLink : null) : meeting.location;

    const created = await createCalendarEvent(account.id, account.externalId || 'primary', {
      summary: meeting.title,
      description: meeting.notes,
      location: eventLocation,
      startISO: meeting.startsAt.toISOString(),
      endISO: meeting.endsAt.toISOString(),
      timezone: profile?.timezone || 'UTC',
      attendeeEmail: meeting.inviteeEmail,
      attendeeName: meeting.inviteeName,
      withMeet,
    });

    await prisma.meeting.update({
      where: { id: meeting.id },
      data: {
        externalEventId: created.externalEventId,
        externalCalendarId: created.externalCalendarId,
        // Only persist a newly-generated Meet link; never clobber a custom link.
        ...(withMeet && created.meetLink ? { meetLink: created.meetLink } : {}),
      },
    });

    return (withMeet ? created.meetLink : meeting.meetLink) ?? null;
  } catch (err) {
    console.error('[calendar] push failed (continuing):', (err as Error)?.message);
    return null;
  }
}

/** Move/edit the mirrored event after a reschedule or detail edit. */
export async function patchMeetingCalendarEvent(meetingId: string): Promise<void> {
  try {
    if (!isCalendarConfigured()) return;
    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
    if (!meeting || !meeting.externalEventId) return;
    const account = await getActiveCalendarAccount(meeting.userId);
    if (!account) return;

    const profile = await prisma.bookingProfile
      .findUnique({ where: { userId: meeting.userId }, select: { timezone: true } })
      .catch(() => null);

    const updated = await updateCalendarEvent(
      account.id,
      meeting.externalCalendarId || account.externalId || 'primary',
      meeting.externalEventId,
      {
        summary: meeting.title,
        description: meeting.notes,
        location: meeting.location,
        startISO: meeting.startsAt.toISOString(),
        endISO: meeting.endsAt.toISOString(),
        timezone: profile?.timezone || 'UTC',
        attendeeEmail: meeting.inviteeEmail,
        attendeeName: meeting.inviteeName,
      },
    );

    if (updated.meetLink && updated.meetLink !== meeting.meetLink) {
      await prisma.meeting.update({ where: { id: meeting.id }, data: { meetLink: updated.meetLink } });
    }
  } catch (err) {
    console.error('[calendar] patch failed (continuing):', (err as Error)?.message);
  }
}

/** Delete the mirrored event when a meeting is cancelled. */
export async function removeMeetingCalendarEvent(meetingId: string): Promise<void> {
  try {
    if (!isCalendarConfigured()) return;
    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
    if (!meeting || !meeting.externalEventId) return;
    const account = await getActiveCalendarAccount(meeting.userId);
    if (!account) return;

    await deleteCalendarEvent(
      account.id,
      meeting.externalCalendarId || account.externalId || 'primary',
      meeting.externalEventId,
    );
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { externalEventId: null, meetLink: null },
    });
  } catch (err) {
    console.error('[calendar] remove failed (continuing):', (err as Error)?.message);
  }
}
