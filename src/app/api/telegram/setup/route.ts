import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export const runtime = 'nodejs';

// GET /api/telegram/setup - Get webhook setup info
// POST /api/telegram/setup - Register webhook with Telegram
// DELETE /api/telegram/setup - Delete webhook (for testing)

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://leadflowx-neon.vercel.app";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    return NextResponse.json({ 
      error: "Telegram bot not configured",
      configured: false 
    }, { status: 500 });
  }

  try {
    // Get current webhook info
    const webhookInfoRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getWebhookInfo`
    );
    const webhookInfo = await webhookInfoRes.json();

    // Get bot info
    const botInfoRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getMe`
    );
    const botInfo = await botInfoRes.json();

    const expectedWebhookUrl = `${APP_URL}/api/telegram/webhook`;

    return NextResponse.json({
      configured: true,
      bot: botInfo.ok ? {
        username: botInfo.result.username,
        firstName: botInfo.result.first_name,
      } : null,
      webhook: {
        url: webhookInfo.result?.url || null,
        expectedUrl: expectedWebhookUrl,
        isCorrect: webhookInfo.result?.url === expectedWebhookUrl,
        hasPendingUpdates: webhookInfo.result?.pending_update_count > 0,
        lastError: webhookInfo.result?.last_error_message || null,
        lastErrorDate: webhookInfo.result?.last_error_date 
          ? new Date(webhookInfo.result.last_error_date * 1000).toISOString()
          : null,
      },
      instructions: webhookInfo.result?.url !== expectedWebhookUrl
        ? "Call POST /api/telegram/setup to register the webhook"
        : "Webhook is correctly configured",
    });
  } catch (err) {
    console.error("Telegram setup error:", err);
    return NextResponse.json(
      { error: "Failed to get Telegram setup info" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    return NextResponse.json({ 
      error: "Telegram bot not configured" 
    }, { status: 500 });
  }

  try {
    const webhookUrl = `${APP_URL}/api/telegram/webhook`;

    // Register the webhook with Telegram. When a secret is configured, register
    // it as secret_token so Telegram signs every update with the
    // X-Telegram-Bot-Api-Secret-Token header (validated in the webhook route).
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const setWebhookBody: Record<string, unknown> = {
      url: webhookUrl,
      allowed_updates: ["message"],
      drop_pending_updates: true, // Clear any pending updates
    };
    if (webhookSecret) setWebhookBody.secret_token = webhookSecret;

    const setWebhookRes = await fetch(
      `https://api.telegram.org/bot${botToken}/setWebhook`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setWebhookBody),
      }
    );

    const setWebhookResult = await setWebhookRes.json();

    if (!setWebhookResult.ok) {
      return NextResponse.json({
        success: false,
        error: "Failed to register webhook",
        details: setWebhookResult.description,
      }, { status: 500 });
    }

    // Get bot info
    const botInfoRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getMe`
    );
    const botInfo = await botInfoRes.json();

    return NextResponse.json({
      success: true,
      message: "Webhook registered successfully",
      webhookUrl,
      bot: botInfo.ok ? {
        username: botInfo.result.username,
        firstName: botInfo.result.first_name,
      } : null,
      instructions: `Your webhook is now registered. Users can start the bot at https://t.me/${botInfo.result?.username}`,
    });
  } catch (err) {
    console.error("Telegram webhook setup error:", err);
    return NextResponse.json(
      { error: "Failed to setup Telegram webhook" },
      { status: 500 }
    );
  }
}

// DELETE - Remove webhook (for testing/reset)
export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    return NextResponse.json({ 
      error: "Telegram bot not configured" 
    }, { status: 500 });
  }

  try {
    const deleteWebhookRes = await fetch(
      `https://api.telegram.org/bot${botToken}/deleteWebhook`
    );
    const result = await deleteWebhookRes.json();

    return NextResponse.json({
      success: result.ok,
      message: result.ok 
        ? "Webhook deleted. Bot will now use getUpdates polling."
        : "Failed to delete webhook",
    });
  } catch (err) {
    console.error("Telegram webhook delete error:", err);
    return NextResponse.json(
      { error: "Failed to delete Telegram webhook" },
      { status: 500 }
    );
  }
}