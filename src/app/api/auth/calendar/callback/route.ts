import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';
import {
  exchangeCodeForCalendarTokens,
  getCalendarRedirectUri,
  decodeCalendarState,
} from '@/lib/google-calendar';

// GET /api/auth/calendar/callback — Google redirects here with ?code&state.
// Exchanges the code, then upserts a CalendarAccount for the host (one row per
// user+provider). Redirects back to the Integrations page either way.
const DEST = '/settings/connected-accounts';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const redirectUri = getCalendarRedirectUri(request.nextUrl.origin);

  if (error) {
    return NextResponse.redirect(new URL(`${DEST}?calendar_error=${encodeURIComponent(error)}`, request.url));
  }
  if (!code || !state) {
    return NextResponse.redirect(new URL(`${DEST}?calendar_error=missing_params`, request.url));
  }

  const decoded = decodeCalendarState(state);
  if (!decoded) {
    return NextResponse.redirect(new URL(`${DEST}?calendar_error=bad_state`, request.url));
  }

  try {
    const tokens = await exchangeCodeForCalendarTokens(code, redirectUri);

    // Verify the host still belongs to the org in the state (defense in depth —
    // state is echoed by Google, so re-check it maps to a real membership).
    const user = await prisma.user.findFirst({
      where: { id: decoded.userId, organizationId: decoded.organizationId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.redirect(new URL(`${DEST}?calendar_error=unknown_user`, request.url));
    }

    await prisma.calendarAccount.upsert({
      where: { userId_provider: { userId: decoded.userId, provider: 'google' } },
      create: {
        provider: 'google',
        organizationId: decoded.organizationId,
        userId: decoded.userId,
        email: tokens.email || '',
        externalId: 'primary',
        oauthToken: encrypt(tokens.access_token),
        oauthRefreshToken: encrypt(tokens.refresh_token),
        oauthTokenExpiry: new Date(tokens.expiry_date),
        isActive: true,
      },
      update: {
        organizationId: decoded.organizationId,
        email: tokens.email || '',
        oauthToken: encrypt(tokens.access_token),
        // Google only returns a refresh_token on first consent; keep the old one
        // if this grant didn't include a fresh one.
        ...(tokens.refresh_token ? { oauthRefreshToken: encrypt(tokens.refresh_token) } : {}),
        oauthTokenExpiry: new Date(tokens.expiry_date),
        isActive: true,
      },
    });

    return NextResponse.redirect(new URL(`${DEST}?calendar_connected=true`, request.url));
  } catch (err: any) {
    console.error('Calendar OAuth callback error:', err);
    return NextResponse.redirect(
      new URL(`${DEST}?calendar_error=${encodeURIComponent(err.message || 'exchange_failed')}`, request.url),
    );
  }
}
