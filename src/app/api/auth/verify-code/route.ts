import { NextRequest, NextResponse } from 'next/server';
import { verifyCode, VerificationType } from '@/lib/verification';
import { generateSecureToken } from '@/lib/email-service';
import { prisma } from '@/lib/prisma';
import { sendEmail, welcomeEmail } from '@/lib/email-service';
import { createClient } from '@supabase/supabase-js';

// In-memory store for reset tokens (in production, use Redis)
const resetTokens = new Map<string, { email: string; expiresAt: number }>();

export async function POST(request: NextRequest) {
  try {
    const { email, code, type } = await request.json();

    // Validate inputs
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    if (!code || typeof code !== 'string' || code.length !== 6) {
      return NextResponse.json({ error: 'Invalid code format' }, { status: 400 });
    }

    if (!type || !['signup', 'password_reset', 'email_change'].includes(type)) {
      return NextResponse.json({ error: 'Invalid verification type' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Verify the code
    const result = await verifyCode(normalizedEmail, code, type as VerificationType);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error, attemptsRemaining: result.attemptsRemaining },
        { status: 400 }
      );
    }

    // Handle success based on type
    if (type === 'password_reset') {
      // Return success with email - client will redirect to reset-password page
      return NextResponse.json({ success: true, email: normalizedEmail });
    }

    if (type === 'signup') {
      // Mark email as verified in our database
      const updatedUser = await prisma.user.update({
        where: { email: normalizedEmail },
        data: { emailVerified: true },
        select: { id: true, name: true, email: true },
      });

      // Also update Supabase Auth to confirm email
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

      if (supabaseUrl && serviceRoleKey && updatedUser.id) {
        const adminClient = createClient(supabaseUrl, serviceRoleKey, {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        });

        // Confirm the user's email in Supabase Auth
        await adminClient.auth.admin.updateUserById(updatedUser.id, {
          email_confirm: true,
        });

        // Generate a magic link for automatic login
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const { data: magicLinkData, error: magicLinkError } = await adminClient.auth.admin.generateLink({
          type: 'magiclink',
          email: normalizedEmail,
          options: {
            redirectTo: `${appUrl}/auth/callback`,
          },
        });

        if (!magicLinkError && magicLinkData?.properties) {
          // Return the OTP token hash so the client can establish the session
          // directly via `supabase.auth.verifyOtp({ token_hash, type })`.
          //
          // We deliberately do NOT rely on the magic-link redirect to
          // /auth/callback: the browser client uses the PKCE flow, but this
          // link is minted server-side (no code_verifier in the browser), so
          // the redirect can't complete the exchange — onAuthStateChange never
          // fires SIGNED_IN and the callback times out after 10s → /login.
          // verifyOtp with the token hash bypasses that entirely.
          const props = magicLinkData.properties as {
            action_link?: string;
            hashed_token?: string;
            verification_type?: string;
          };

          return NextResponse.json({
            success: true,
            verified: true,
            tokenHash: props.hashed_token,
            verificationType: props.verification_type || 'magiclink',
            // Kept as a fallback for older clients.
            magicLink: props.action_link,
          });
        }
      }

      // Send welcome email
      if (updatedUser) {
        const emailContent = welcomeEmail(updatedUser.name || 'there');
        await sendEmail({
          to: normalizedEmail,
          ...emailContent,
        });
      }

      return NextResponse.json({ success: true, verified: true });
    }

    if (type === 'email_change') {
      // The email change should be handled by the settings page
      return NextResponse.json({ success: true, verified: true });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Verify Code] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}

// Export function to validate reset tokens (used by reset-password)
export function validateResetToken(token: string): { email: string } | null {
  const data = resetTokens.get(token);
  if (!data || data.expiresAt < Date.now()) {
    return null;
  }
  // Delete token after use (one-time use)
  resetTokens.delete(token);
  return { email: data.email };
}