import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getCalendarAuthUrl, isCalendarConfigured } from '@/lib/google-calendar';

// GET /api/auth/calendar/connect — begin the Google Calendar OAuth flow for the
// signed-in host. Returns { authUrl } for the client to redirect to. State
// carries both org and user so the callback attributes the calendar correctly.
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!isCalendarConfigured()) {
    return NextResponse.json(
      { error: 'Google Calendar is not configured on this server.' },
      { status: 503 },
    );
  }

  const origin = request.headers.get('origin') || request.nextUrl.origin;
  const authUrl = getCalendarAuthUrl(auth.organizationId, auth.userId, origin);
  return NextResponse.json({ authUrl });
}
