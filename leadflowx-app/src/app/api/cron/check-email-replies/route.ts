import { NextResponse } from 'next/server';
import { checkEmailReplies } from '@/lib/email-listener';

// Called by Vercel Cron every 5 minutes
export async function GET() {
  try {
    const result = await checkEmailReplies();
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[Cron] Email check failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
