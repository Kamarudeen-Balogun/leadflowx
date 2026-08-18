export const runtime = 'nodejs';

import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getRegisteredChatIds } from "@/lib/telegram";

// Auth-gated: previously world-readable, which leaked the platform's registered
// Telegram chat IDs to any anonymous caller. Both in-app callers (settings,
// connected-accounts) run in an authenticated session, matching /api/telegram.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const chatIds = await getRegisteredChatIds();

  return NextResponse.json({
    botHandle: process.env.TELEGRAM_BOT_HANDLE || "",
    chatIds: chatIds || [],
  });
}
