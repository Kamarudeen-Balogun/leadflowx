export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import { addChatId } from "@/lib/telegram";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// POST /api/telegram/webhook
// Telegram sends updates here when users interact with the bot
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Handle /start command — auto-register the user
    const message = body?.message;
    if (!message) return NextResponse.json({ ok: true });

    const chatId = String(message.chat?.id);
    const text = (message.text || "").trim();

    if (text === "/start" || text.startsWith("/start ")) {
      await addChatId(chatId);

      const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
      if (botToken) {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: `✅ You're now connected to LeadFlowX!\n\nYou will receive notifications about:\n• New leads and AI processing\n• Email replies and sentiment analysis\n• High-intent leads ready for outreach\n• Sequence completions\n\nManage your notifications at:\n${APP_URL}/settings\n\nYour Chat ID: ${chatId}`,
            parse_mode: "HTML",
          }),
        });
      }

      return NextResponse.json({ ok: true });
    }

    // Handle /stop command — unregister
    if (text === "/stop") {
      const { removeChatId } = await import("@/lib/telegram");
      await removeChatId(chatId);

      const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
      if (botToken) {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: "🔕 You've been unsubscribed from LeadFlowX notifications. Send /start to re-subscribe.",
          }),
        });
      }

      return NextResponse.json({ ok: true });
    }

    // Handle /id command — show chat ID
    if (text === "/id") {
      const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
      if (botToken) {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: `Your Chat ID: ${chatId}\n\nAdd this in LeadFlowX Settings → Telegram to receive notifications.`,
          }),
        });
      }
      return NextResponse.json({ ok: true });
    }

    // Unknown command — show help
    if (text.startsWith("/")) {
      const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
      if (botToken) {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: "LeadFlowX Bot\n\n/start — Subscribe to notifications\n/stop — Unsubscribe\n/id — Show your Chat ID",
          }),
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Telegram Webhook] Error:", err);
    return NextResponse.json({ ok: true });
  }
}
