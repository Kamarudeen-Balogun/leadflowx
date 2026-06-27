export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import { getRegisteredChatIds, addChatId, removeChatId, sendTelegramTest } from "@/lib/telegram";

export async function GET() {
  const chatIds = await getRegisteredChatIds();
  return NextResponse.json({ chatIds });
}

export async function POST(request: NextRequest) {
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
