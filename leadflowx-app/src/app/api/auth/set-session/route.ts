import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie } from '@/lib/session';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, email } = body;

  if (!userId || !email) {
    return NextResponse.json({ error: 'Missing userId or email' }, { status: 400 });
  }

  const cookieValue = createSessionCookie(userId, email);
  const response = NextResponse.json({ success: true });

  response.headers.set('Set-Cookie', `lfx_session=${cookieValue}; Path=/; Max-Age=604800; SameSite=Lax`);

  return response;
}
