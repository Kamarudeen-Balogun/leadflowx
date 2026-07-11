import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/telegram/status - Check Telegram connection status
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: {
        telegramChatId: true,
        telegramUsername: true,
        telegramConnectedAt: true,
        telegramAuthPending: true,
        telegramAuthExpires: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isConnected = !!user.telegramChatId;
    const isPending = user.telegramAuthPending && 
      user.telegramAuthExpires && 
      new Date() < new Date(user.telegramAuthExpires);

    return NextResponse.json({
      connected: isConnected,
      pending: isPending,
      chatId: user.telegramChatId,
      username: user.telegramUsername,
      connectedAt: user.telegramConnectedAt,
    });
  } catch (err) {
    console.error("Telegram status error:", err);
    return NextResponse.json({ error: "Failed to check status" }, { status: 500 });
  }
}

// DELETE /api/telegram/status - Disconnect Telegram
export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        telegramChatId: null,
        telegramUsername: null,
        telegramConnectedAt: null,
        telegramAuthPending: false,
        telegramAuthToken: null,
        telegramAuthExpires: null,
      },
    });

    return NextResponse.json({ success: true, message: "Telegram disconnected" });
  } catch (err) {
    console.error("Telegram disconnect error:", err);
    return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 });
  }
}