import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get the bot token from environment
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!botToken) {
      return NextResponse.json({ error: "Telegram bot not configured" }, { status: 500 });
    }

    // Get bot info to get the username
    const botInfoRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
    const botInfo = await botInfoRes.json();
    
    if (!botInfo.ok) {
      return NextResponse.json({ error: "Failed to get bot info" }, { status: 500 });
    }

    const botUsername = botInfo.result.username;
    
    // Redirect to the bot with a start command that includes the organization ID
    const authUrl = `https://t.me/${botUsername}?start=${encodeURIComponent(auth.organizationId)}`;
    
    return NextResponse.json({ authUrl, botHandle: `@${botUsername}` });
  } catch (err) {
    console.error("Telegram connect error:", err);
    return NextResponse.json({ error: "Failed to connect to Telegram" }, { status: 500 });
  }
}