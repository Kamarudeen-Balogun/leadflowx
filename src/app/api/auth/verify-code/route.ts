import { NextRequest, NextResponse } from 'next/server';
import { verifyCode, VerificationType } from '@/lib/verification';
import { generateSecureToken } from '@/lib/email-service';
import { prisma } from '@/lib/prisma';
import { sendEmail, welcomeEmail } from '@/lib/email-service';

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
      // Generate a secure reset token
      const token = generateSecureToken();
      resetTokens.set(token, {
        email: normalizedEmail,
        expiresAt: Date.now() + 15 * 60 * 1000, // 15 minutes
      });

      // Clean up expired tokens
      for (const [key, value] of resetTokens.entries()) {
        if (value.expiresAt < Date.now()) {
          resetTokens.delete(key);
        }
      }

      return NextResponse.json({ success: true, token });
    }

    if (type === 'signup') {
      // Mark email as verified
      await prisma.user.update({
        where: { email: normalizedEmail },
        data: { emailVerified: true },
      });

      // Get user info for welcome email
      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { name: true, email: true },
      });

      // Send welcome email
      if (user) {
        const emailContent = welcomeEmail(user.name || 'there');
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