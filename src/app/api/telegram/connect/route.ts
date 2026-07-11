import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";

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
    
    // Generate a secure one-time auth token
    const authToken = randomBytes(32).toString('hex');
    const authExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Store the pending auth in the user record
    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        telegramAuthPending: true,
        telegramAuthToken: authToken,
        telegramAuthExpires: authExpires,
      },
    });

    // Create the deep link with the auth token
    const authUrl = `https://t.me/${botUsername}?start=${encodeURIComponent(authToken)}`;
    
    return NextResponse.json({ 
      authUrl, 
      botHandle: `@${botUsername}`,
      message: "Opening Telegram... Please start the bot to complete connection."
    });
  } catch (err) {
    console.error("Telegram connect error:", err);
    return NextResponse.json({ error: "Failed to connect to Telegram" }, { status: 500 });
  }
}