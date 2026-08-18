import { NextRequest, NextResponse } from 'next/server';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, passwordResetEmail } from '@/lib/email-service';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    // Per-IP throttle — emails a reset code to a user-supplied address; bound
    // the email-bomb / enumeration-probe vector across instances.
    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`forgot-password:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again shortly.' },
        { status: 429 },
      );
    }

    const { email } = await request.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json({ error: 'Invalid email format' }, { status: 400 });
    }

    // Check if user exists (but don't reveal this to prevent enumeration)
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { name: true, email: true },
    });

    // Create verification code (even if user doesn't exist, to prevent enumeration)
    const result = await createVerificationCode(normalizedEmail, 'password_reset');

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 429 });
    }

    // Only send email if user exists
    if (user) {
      const emailContent = passwordResetEmail(result.code!, user.name || undefined);
      await sendEmail({
        to: normalizedEmail,
        ...emailContent,
      });
    }

    // Always return success to prevent email enumeration
    return NextResponse.json({ 
      success: true, 
      message: 'If an account exists, a reset code has been sent' 
    });
  } catch (error) {
    console.error('[Forgot Password] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}