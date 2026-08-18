export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://leadflowx-neon.vercel.app";

// POST /api/telegram/webhook
// Telegram sends updates here when users interact with the bot
export async function POST(request: NextRequest) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || "";

  if (!botToken) {
    return NextResponse.json({ error: "Bot not configured" }, { status: 500 });
  }

  // Verify the update genuinely came from Telegram. When TELEGRAM_WEBHOOK_SECRET
  // is set (and registered via setWebhook's secret_token in /api/telegram/setup),
  // Telegram echoes it in this header. Reject anything else so spoofed updates
  // can't drive account linking/unlinking. Respond 200 so a rejected caller
  // can't distinguish a bad secret from a handled update. If the secret is unset
  // we skip the check to stay compatible with an already-registered webhook.
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (webhookSecret) {
    const provided = request.headers.get("x-telegram-bot-api-secret-token");
    if (provided !== webhookSecret) {
      return NextResponse.json({ ok: true });
    }
  }

  try {
    const body = await request.json();

    // Handle messages
    const message = body?.message;
    if (!message) return NextResponse.json({ ok: true });

    const chatId = String(message.chat?.id);
    const telegramUsername = message.from?.username || null;
    const text = (message.text || "").trim();

    // Helper function to send Telegram message
    const sendTelegramMessage = async (text: string, parseMode: string = "HTML") => {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: parseMode,
        }),
      });
    };

    // Handle /start command with auth token
    if (text.startsWith("/start ")) {
      const authToken = text.substring(7).trim();
      
      // Find user with this auth token
      const user = await prisma.user.findFirst({
        where: {
          telegramAuthToken: authToken,
          telegramAuthPending: true,
          telegramAuthExpires: { gte: new Date() },
        },
      });

      if (!user) {
        await sendTelegramMessage(
          `❌ <b>Authentication Failed</b>\n\n` +
          `This connection link is invalid or has expired.\n\n` +
          `Please go to ${APP_URL}/settings and click "Connect Telegram" to get a new link.`
        );
        return NextResponse.json({ ok: true });
      }

      // Check if this Telegram account is already connected to another user
      const existingConnection = await prisma.user.findFirst({
        where: {
          telegramChatId: chatId,
          id: { not: user.id },
        },
      });

      if (existingConnection) {
        await sendTelegramMessage(
          `⚠️ <b>Already Connected</b>\n\n` +
          `This Telegram account is already connected to another LeadFlowX account.\n\n` +
          `Please disconnect from that account first, or contact support if you believe this is an error.`
        );
        return NextResponse.json({ ok: true });
      }

      // Complete the connection
      await prisma.user.update({
        where: { id: user.id },
        data: {
          telegramChatId: chatId,
          telegramUsername: telegramUsername,
          telegramConnectedAt: new Date(),
          telegramAuthPending: false,
          telegramAuthToken: null,
          telegramAuthExpires: null,
        },
      });

      // Send success message with instructions
      await sendTelegramMessage(
        `✅ <b>Successfully Connected!</b>\n\n` +
        `Welcome to LeadFlowX, ${user.name || user.email}!\n\n` +
        `You will now receive notifications about:\n` +
        `• 🎯 New leads and AI processing\n` +
        `• 📧 Email replies and sentiment analysis\n` +
        `• 🔥 High-intent leads ready for outreach\n` +
        `• ✅ Sequence completions\n\n` +
        `<b>Available Commands:</b>\n` +
        `/status — Check your connection status\n` +
        `/help — Show available commands\n` +
        `/disconnect — Disconnect your account\n\n` +
        `Manage your notifications at: ${APP_URL}/settings`
      );

      return NextResponse.json({ ok: true, connected: true, userId: user.id });
    }

    // Handle plain /start command (no token)
    if (text === "/start") {
      // Check if this chat is already connected to a user
      const existingUser = await prisma.user.findFirst({
        where: { telegramChatId: chatId },
      });

      if (existingUser) {
        // Already connected - show status
        const connectedAt = existingUser.telegramConnectedAt 
          ? new Date(existingUser.telegramConnectedAt).toLocaleDateString() 
          : "Unknown";
        await sendTelegramMessage(
          `✅ <b>You're Already Connected!</b>\n\n` +
          `Your Telegram is linked to: ${existingUser.name || existingUser.email}\n` +
          `Connected since: ${connectedAt}\n\n` +
          `You'll receive notifications about your leads here.\n\n` +
          `<b>Commands:</b>\n` +
          `/status — Check connection status\n` +
          `/help — Show available commands\n` +
          `/disconnect — Unlink your account`
        );
      } else {
        // Not connected - provide chat ID and instructions
        await sendTelegramMessage(
          `👋 <b>Welcome to LeadFlowX!</b>\n\n` +
          `Your Chat ID is: <code>${chatId}</code>\n\n` +
          `<b>To connect your account:</b>\n` +
          `1. Go to ${APP_URL}/settings\n` +
          `2. Find the Telegram section\n` +
          `3. Enter your Chat ID: <code>${chatId}</code>\n` +
          `4. Or click "Connect Telegram" for automatic setup\n\n` +
          `💡 <b>Tip:</b> Copy your Chat ID above and use it on the settings page to receive notifications.`
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Handle /status command
    if (text === "/status") {
      const user = await prisma.user.findFirst({
        where: { telegramChatId: chatId },
      });

      if (user) {
        const connectedAt = user.telegramConnectedAt 
          ? new Date(user.telegramConnectedAt).toLocaleDateString() 
          : "Unknown";
        await sendTelegramMessage(
          `📊 <b>Connection Status</b>\n\n` +
          `✅ Connected to LeadFlowX\n` +
          `👤 Account: ${user.name || user.email}\n` +
          `📅 Connected: ${connectedAt}\n` +
          `🆔 Chat ID: ${chatId}\n\n` +
          `Manage at: ${APP_URL}/settings`
        );
      } else {
        await sendTelegramMessage(
          `📊 <b>Connection Status</b>\n\n` +
          `❌ Not connected to any LeadFlowX account.\n\n` +
          `Go to ${APP_URL}/settings to connect.`
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Handle /disconnect command
    if (text === "/disconnect") {
      const user = await prisma.user.findFirst({
        where: { telegramChatId: chatId },
      });

      if (user) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            telegramChatId: null,
            telegramUsername: null,
            telegramConnectedAt: null,
            telegramAuthPending: false,
            telegramAuthToken: null,
            telegramAuthExpires: null,
          },
        });

        await sendTelegramMessage(
          `🔌 <b>Disconnected</b>\n\n` +
          `Your Telegram account has been disconnected from LeadFlowX.\n\n` +
          `You will no longer receive notifications.\n\n` +
          `To reconnect, go to ${APP_URL}/settings`
        );
      } else {
        await sendTelegramMessage(
          `❌ <b>Not Connected</b>\n\n` +
          `This Telegram account is not connected to any LeadFlowX account.`
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Handle /help command
    if (text === "/help") {
      await sendTelegramMessage(
        `📚 <b>LeadFlowX Bot Help</b>\n\n` +
        `<b>Commands:</b>\n` +
        `/start — Connect your account\n` +
        `/status — Check connection status\n` +
        `/disconnect — Disconnect your account\n` +
        `/help — Show this help message\n\n` +
        `<b>Notifications you'll receive:</b>\n` +
        `• New leads captured\n` +
        `• AI enrichment complete\n` +
        `• High-intent lead alerts\n` +
        `• Email replies detected\n` +
        `• Sequence completions\n\n` +
        `Manage settings: ${APP_URL}/settings`
      );
      return NextResponse.json({ ok: true });
    }

    // Unknown command
    if (text.startsWith("/")) {
      await sendTelegramMessage(
        `❓ <b>Unknown Command</b>\n\n` +
        `Use /help to see available commands.`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Telegram Webhook] Error:", err);
    return NextResponse.json({ ok: true });
  }
}