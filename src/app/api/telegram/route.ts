export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getRegisteredChatIds, addChatId, removeChatId, sendTelegramTest } from "@/lib/telegram";

// Both handlers require an authenticated session. The chat registry was
// previously world-readable and world-writable, letting anyone enumerate chat
// IDs or register/remove their own to hijack notification delivery.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const chatIds = await getRegisteredChatIds();
  return NextResponse.json({ chatIds });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { chatId, action } = body;

  if (!chatId) {
    return NextResponse.json({ error: "chatId is required" }, { status: 400 });
  }

  if (action === "remove") {
    await removeChatId(chatId);
    return NextResponse.json({ removed: true });
  }

  // Default: add and test
  await addChatId(chatId);
  const sent = await sendTelegramTest(chatId);

  return NextResponse.json({ added: true, testSent: sent });
}
