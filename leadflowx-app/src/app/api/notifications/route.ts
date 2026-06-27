import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/notifications";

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

  const notification = await createNotification({
    type: type || "system",
    title,
    message,
    leadId: leadId || null,
    data: data || null,
    sendTelegram,
  });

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
