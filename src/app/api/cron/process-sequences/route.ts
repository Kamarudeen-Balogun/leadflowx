import { NextRequest, NextResponse } from 'next/server';
import { processSequences } from '@/lib/sequence-processor';
import { assertCronAuth } from '@/lib/cron-auth';

// Advance active email sequences. Scheduled by Supabase pg_cron every ~2 minutes
// (see supabase/migrations/063_sequences_cron.sql), replacing the old in-process
// setInterval loop that competed for the single pooled DB connection on Vercel.
//
// GET handler → net.http_get, matching process-queue / check-email-replies.
// Gated by the shared cron secret (fail-closed when CRON_SECRET is unset).

// Give the function headroom over the default 10s. processSequences() also
// self-bounds with a soft deadline so it returns before this cap.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const stats = await processSequences();
    return NextResponse.json({ success: true, ...stats });
  } catch (error: any) {
    console.error('[Cron] Sequence processing failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
