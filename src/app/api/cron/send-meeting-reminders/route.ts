import { NextRequest, NextResponse } from 'next/server';
import { processMeetingReminders } from '@/lib/meeting-reminders';
import { assertCronAuth } from '@/lib/cron-auth';

// Send ~30-minute pre-meeting reminders to invitee + host. Scheduled by Supabase
// pg_cron every ~5 minutes (see supabase/migrations/064_meeting_reminders_cron.sql).
//
// GET handler → net.http_get, matching process-queue / check-email-replies.
// Gated by the shared cron secret (fail-closed when CRON_SECRET is unset).

// Headroom over the default 10s; the processor is bounded (take: 200).
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const stats = await processMeetingReminders();
    return NextResponse.json({ success: true, ...stats });
  } catch (error: any) {
    console.error('[Cron] Meeting reminders failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
