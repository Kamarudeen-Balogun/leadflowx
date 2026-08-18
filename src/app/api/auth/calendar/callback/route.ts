import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/encryption';
import {
  exchangeCodeForCalendarTokens,
  getCalendarRedirectUri,
} from '@/lib/google-calendar';
import { resolveConnectState } from '@/lib/oauth-state';

// GET /api/auth/calendar/callback — Google redirects here with ?code&state.
// Exchanges the code, then upserts a CalendarAccount for the host (one row per
// user+provider). Redirects back to the Integrations page either way.
const DEST = '/connected-accounts';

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

  // Verify the signed state and bind it to the live session — never trust the
  // org/user echoed back by Google. This closes the OAuth login-CSRF where a
  // victim who completes consent would have their calendar linked into the
  // attacker's workspace (SEC-002).
  const resolved = await resolveConnectState(state);
  if (!resolved.ok) {
    return NextResponse.redirect(new URL(`${DEST}?calendar_error=${encodeURIComponent(resolved.error)}`, request.url));
  }
  const { organizationId, userId } = resolved;

  try {
    const tokens = await exchangeCodeForCalendarTokens(code, redirectUri);

    await prisma.calendarAccount.upsert({
      where: { userId_provider: { userId, provider: 'google' } },
      create: {
        provider: 'google',
        organizationId,
        userId,
        email: tokens.email || '',
        externalId: 'primary',
        oauthToken: encrypt(tokens.access_token),
        oauthRefreshToken: encrypt(tokens.refresh_token),
        oauthTokenExpiry: new Date(tokens.expiry_date),
        isActive: true,
      },
      update: {
        organizationId,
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
