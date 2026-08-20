import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';
import { consumeResetToken } from '@/lib/verification';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    // Per-IP throttle — bounds abuse of this sensitive mutation endpoint.
    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`reset-password:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again shortly.' },
        { status: 429 },
      );
    }

    const { email, password, verificationToken } = await request.json();

    // Validate inputs
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    // Validate password strength FIRST — pure checks with no side effects, so a
    // weak password never burns the one-time reset token below (the user can fix
    // the password and resubmit with the same token).
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    if (!/[A-Z]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain an uppercase letter' }, { status: 400 });
    }

    if (!/[a-z]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a lowercase letter' }, { status: 400 });
    }

    if (!/[0-9]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a number' }, { status: 400 });
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a special character' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // ── SECURITY GATE ──────────────────────────────────────────────────────────
    // Consume the single-use reset token minted by /api/auth/verify-code AFTER the
    // emailed 6-digit code was verified. This is the ONLY proof the caller ever
    // received the reset code. Checked BEFORE the user lookup so the response is
    // identical whether or not the email exists (no account-enumeration oracle),
    // and fail-closed: no valid token → no password change, full stop.
    const tokenOk = await consumeResetToken(normalizedEmail, verificationToken);
    if (!tokenOk) {
      return NextResponse.json(
        { error: 'Your reset session has expired. Please restart the password reset.' },
        { status: 400 },
      );
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Update password in Supabase Auth using service role (no session required)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[Reset Password] Missing Supabase configuration');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // public.users.id === auth.users.id (set at signup), so look the auth user up
    // by id directly instead of enumerating every auth user with listUsers().
    const { data: gotUser } = await adminClient.auth.admin.getUserById(user.id);
    const authUser = gotUser?.user;

    if (!authUser) {
      // No auth.users partner for this app row (a rare orphan). Recreate it with
      // the new password so the account is usable again.
      console.log('[Reset Password] Auth user missing, recreating...');
      const { error: createError } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          name: user.name || '',
        },
      });

      if (createError) {
        console.error('[Reset Password] Error creating user in Supabase Auth:', createError);
        return NextResponse.json({ error: 'Failed to create user account' }, { status: 500 });
      }

      console.log('[Reset Password] User created in Supabase Auth');
    } else {
      // User exists - update their password
      const { error: updateError } = await adminClient.auth.admin.updateUserById(authUser.id, {
        password,
      });

      if (updateError) {
        console.error('[Reset Password] Supabase error:', updateError);
        return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
      }
    }

    // SEC-A15: a password reset must terminate every existing session for this
    // account (the whole point after a suspected compromise). Bump the session
    // epoch so all outstanding lfx_session cookies — including any the attacker
    // holds — stop authenticating in getAuthContext.
    await prisma.user
      .update({ where: { id: user.id }, data: { sessionEpoch: { increment: 1 } } })
      .catch((e) => console.error('[Reset Password] Failed to bump sessionEpoch:', e));

    // Invalidate any remaining password_reset codes/tokens for this email.
    await prisma.verificationCode.updateMany({
      where: {
        email: normalizedEmail,
        type: { in: ['password_reset', 'password_reset_token'] },
        used: false,
      },
      data: { used: true },
    });

    console.log('[Reset Password] Password updated successfully');

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('[Reset Password] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
