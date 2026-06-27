import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendTelegramNotification } from "@/lib/telegram";

export async function GET(request: NextRequest) {
  const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";

  const notifications = await prisma.notification.findMany({
    where: unreadOnly ? { read: false } : {},
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const unreadCount = await prisma.notification.count({ where: { read: false } });

  return NextResponse.json({ notifications, unreadCount });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { type, title, message, leadId, data, sendTelegram = true } = body;

  if (!title || !message) {
    return NextResponse.json({ error: "title and message are required" }, { status: 400 });
  }

  const notification = await prisma.notification.create({
    data: {
      type: type || "system",
      title,
      message,
      leadId: leadId || null,
      data: data ? JSON.stringify(data) : null,
    },
  });

  // Send Telegram notification if enabled
  if (sendTelegram) {
    sendTelegramNotification({
      type: type || "system",
      title,
      message,
      leadId: leadId || undefined,
    }).catch((err) => console.error("[Notifications] Telegram error:", err));
  }

  return NextResponse.json(notification, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { id, read } = body;

  if (id) {
    await prisma.notification.update({
      where: { id },
      data: { read: read !== undefined ? read : true },
    });
  }

  return NextResponse.json({ updated: true });
}

export async function DELETE(request: NextRequest) {
  const body = await request.json();
  const { id } = body;

  if (id) {
    await prisma.notification.delete({ where: { id } });
  }

  return NextResponse.json({ deleted: true });
}
