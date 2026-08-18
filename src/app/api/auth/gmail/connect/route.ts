import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { getGmailAuthUrl } from '@/lib/gmail-oauth';

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Use the request's origin to build the redirect URI dynamically
  const origin = request.headers.get('origin') || request.nextUrl.origin;
  const authUrl = getGmailAuthUrl(auth.organizationId, auth.userId, origin);

  return NextResponse.json({ authUrl });
}
