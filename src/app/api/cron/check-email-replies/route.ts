import { NextRequest, NextResponse } from 'next/server';
import { checkEmailReplies } from '@/lib/email-listener';
import { assertCronAuth } from '@/lib/cron-auth';

// Called by Supabase pg_cron every 5 minutes.
// IMAP/Gmail polling across accounts can be slow, so raise the ceiling over the
// 10s default (email-listener has its own per-account timeouts).
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const result = await checkEmailReplies();
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[Cron] Email check failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
