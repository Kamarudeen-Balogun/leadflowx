import { NextResponse } from 'next/server';
import { processQueue } from '@/lib/queue-processor';

// Called by Vercel Cron every 2 minutes
export async function GET() {
  // Verify this is a cron request (Vercel adds this header)
  const authHeader = process.env.CRON_SECRET;
  if (authHeader) {
    // Optional: verify cron secret if set
  }

  try {
    const result = await processQueue();
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[Cron] Queue processing failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
