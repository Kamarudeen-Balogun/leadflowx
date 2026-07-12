import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie } from '@/lib/session';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, email } = body;

  if (!userId || !email) {
    return NextResponse.json({ error: 'Missing userId or email' }, { status: 400 });
  }

  // Verify user exists in database before creating session
  // This prevents sessions from being created for deleted users
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, organizationId: true }
  });

  if (!user) {
    return NextResponse.json({ error: 'User not found in database' }, { status: 404 });
  }

  // Verify email matches (prevent session hijacking via email change)
  if (user.email !== email) {
    return NextResponse.json({ error: 'Email does not match database record' }, { status: 403 });
  }

  const cookieValue = await createSessionCookie(userId, email);
  const response = NextResponse.json({ success: true });

  response.headers.set('Set-Cookie', `lfx_session=${cookieValue}; Path=/; Max-Age=604800; SameSite=Lax`);

  return response;
}
