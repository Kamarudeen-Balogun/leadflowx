import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";

  const notifications = await prisma.notification.findMany({
    where: {
      organizationId: auth.organizationId,
      ...(unreadOnly ? { read: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const unreadCount = await prisma.notification.count({ where: { organizationId: auth.organizationId, read: false } });

  return NextResponse.json({ notifications, unreadCount });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
    organizationId: auth.organizationId,
  });

  return NextResponse.json(notification, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { id, read, markAllRead } = body;

  if (markAllRead) {
    await prisma.notification.updateMany({
      where: { organizationId: auth.organizationId, read: false },
      data: { read: true },
    });
    return NextResponse.json({ updated: true });
  }

  if (id) {
    await prisma.notification.updateMany({
      where: { id, organizationId: auth.organizationId },
      data: { read: read !== undefined ? read : true },
    });
  }

  return NextResponse.json({ updated: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { id } = body;

  if (id) {
    await prisma.notification.deleteMany({ where: { id, organizationId: auth.organizationId } });
  }

  return NextResponse.json({ deleted: true });
}
