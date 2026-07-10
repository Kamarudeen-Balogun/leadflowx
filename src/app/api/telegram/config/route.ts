export const runtime = 'nodejs';

import { NextResponse } from "next/server";
import { getRegisteredChatIds } from "@/lib/telegram";

export async function GET() {
  const chatIds = await getRegisteredChatIds();
  
  return NextResponse.json({
    botHandle: process.env.TELEGRAM_BOT_HANDLE || "",
    chatIds: chatIds || [],
  });
}
