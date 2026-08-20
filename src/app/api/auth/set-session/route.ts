import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createSessionCookie, verifySessionCookie } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';

/**
 * Exchange a verified Supabase access token for an app session cookie.
 *
 * SECURITY: This route mints a signed `lfx_session` cookie, so it must never
 * trust a client-supplied identity. The caller proves who they are with a
 * Supabase `accessToken` (obtained from signInWithPassword / OAuth on the
 * client); we verify it server-side with `getUser(token)` and derive the
 * identity from the *verified* token — never from the request body.
 */
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { accessToken } = body;

  if (!accessToken || typeof accessToken !== 'string') {
    return NextResponse.json({ error: 'Missing accessToken' }, { status: 400 });
  }

  // Verify the token against Supabase. This validates the JWT signature and
  // expiry and returns the authenticated user — the only trustworthy identity.
  const supabase = await createAdminClient();
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data?.user) {
    return NextResponse.json({ error: 'Invalid or expired access token' }, { status: 401 });
  }

  const verifiedId = data.user.id;
  const verifiedEmail = data.user.email;

  if (!verifiedEmail) {
    return NextResponse.json({ error: 'Token has no associated email' }, { status: 401 });
  }

  // Ensure the user exists in our DB (prevents sessions for deleted users).
  const user = await prisma.user.findUnique({
    where: { id: verifiedId },
    select: { id: true, email: true, emailVerified: true, sessionEpoch: true },
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found in database' }, { status: 404 });
  }

  // Never mint a session for an unverified account. Password sign-in can succeed
  // in Supabase even before the app's own email verification, so this is the
  // gate that forces an unverified user through the verify-code flow. The client
  // (login page) reads `needsVerification` to show a re-verify button.
  if (!user.emailVerified) {
    return NextResponse.json(
      { error: 'Please verify your email to continue.', needsVerification: true, email: user.email },
      { status: 403 },
    );
  }

  const cookieValue = await createSessionCookie(verifiedId, verifiedEmail, user.sessionEpoch);
  const response = NextResponse.json({ success: true });

  response.headers.set(
    'Set-Cookie',
    `lfx_session=${cookieValue}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax`,
  );

  return response;
}

/**
 * Clear the app session cookie. Used when a stale session must be discarded
 * client-side (e.g. before signing up a new account) or on logout.
 */
export async function DELETE() {
  // SEC-A15: a real logout bumps the user's session epoch so EVERY existing
  // lfx_session for the account is invalidated — not just the cookie on this
  // device. A copy of the cookie taken before logout will no longer
  // authenticate. Best-effort: if there's no valid session we simply clear the
  // cookie (idempotent), and a bump failure never blocks the logout response.
  try {
    const cookieStore = await cookies();
    const session = await verifySessionCookie(cookieStore.get('lfx_session')?.value);
    if (session?.userId) {
      await prisma.user
        .update({
          where: { id: session.userId },
          data: { sessionEpoch: { increment: 1 } },
        })
        .catch(() => {});
    }
  } catch {
    // Ignore — always fall through to clearing the cookie.
  }

  const response = NextResponse.json({ success: true });
  response.headers.set(
    'Set-Cookie',
    `lfx_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
  );
  return response;
}
