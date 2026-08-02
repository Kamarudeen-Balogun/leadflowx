import { NextRequest, NextResponse } from 'next/server';
import { processQueue } from '@/lib/queue-processor';
import { assertCronAuth } from '@/lib/cron-auth';

// Called by Supabase pg_cron every 2 minutes.
// Lead enrichment calls out to AI/Modal, so give it headroom over the 10s
// default; processQueue itself is single-threaded and bounded.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  try {
    const result = await processQueue();
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[Cron] Queue processing failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
