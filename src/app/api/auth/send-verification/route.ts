import { NextRequest, NextResponse } from 'next/server';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, confirmationEmailCode } from '@/lib/email-service';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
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

    // Get user info
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { name: true, email: true },
    });

    // Create verification code
    const result = await createVerificationCode(normalizedEmail, 'signup');

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 429 });
    }

    // Send verification email
    const emailContent = confirmationEmailCode(result.code!, user?.name || undefined);
    await sendEmail({
      to: normalizedEmail,
      ...emailContent,
    });

    return NextResponse.json({ 
      success: true, 
      message: 'Verification code sent' 
    });
  } catch (error) {
    console.error('[Send Verification] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}