import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';
import { isCalendarConfigured } from '@/lib/google-calendar';

// GET /api/integrations/calendar — connection status for the signed-in host.
// Never returns tokens. `configured` tells the UI whether the connect button
// can do anything (server has Google credentials).
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const account = await prisma.calendarAccount.findFirst({
    where: { userId: auth.userId, provider: 'google' },
    select: { email: true, isActive: true, createdAt: true },
  });

  return NextResponse.json({
    configured: isCalendarConfigured(),
    connected: Boolean(account?.isActive),
    email: account?.email || null,
    // A row that exists but is inactive means the grant was revoked/expired.
    needsReconnect: Boolean(account && !account.isActive),
  });
}

// DELETE /api/integrations/calendar — disconnect the host's calendar. Removes
// the stored tokens; pushed events already on the calendar are left in place.
export async function DELETE() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await prisma.calendarAccount
    .deleteMany({ where: { userId: auth.userId, provider: 'google' } })
    .catch(() => {});

  return NextResponse.json({ success: true });
}
