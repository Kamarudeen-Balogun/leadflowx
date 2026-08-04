import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie } from '@/lib/session';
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
    select: { id: true, email: true, emailVerified: true },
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

  const cookieValue = await createSessionCookie(verifiedId, verifiedEmail);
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
  const response = NextResponse.json({ success: true });
  response.headers.set(
    'Set-Cookie',
    `lfx_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
  );
  return response;
}
