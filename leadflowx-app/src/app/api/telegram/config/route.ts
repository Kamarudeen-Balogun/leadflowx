export const runtime = 'nodejs';

import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    botHandle: process.env.TELEGRAM_BOT_HANDLE || "",
  });
}
