import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  // Support both session-based and header-based authentication
  let auth = await getAuthContext();
  
  // If session-based auth fails, try header-based auth
  if (!auth) {
    const organizationId = request.headers.get("x-organization-id");
    if (organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      });
      
      if (organization) {
        auth = {
          userId: "system",
          organizationId: organization.id,
          organizationName: organization.name || "",
          userRole: "admin",
          userJobRole: "System",
          userEmail: "system@leadflowx.app",
          userName: "System",
        };
      }
    }
  }
  
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";

  // Default to 50 (header dropdown); the full /notifications page requests more.
  // Capped at 200 to keep the payload bounded.
  const limitParam = parseInt(request.nextUrl.searchParams.get("limit") || "50", 10);
  const take = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 50;

  const notifications = await prisma.notification.findMany({
    where: {
      organizationId: auth.organizationId,
      ...(unreadOnly ? { read: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
  });

  const unreadCount = await prisma.notification.count({ where: { organizationId: auth.organizationId, read: false } });

  return NextResponse.json({ notifications, unreadCount });
}

export async function POST(request: NextRequest) {
  // Support both session-based and header-based authentication
  let auth = await getAuthContext();
  
  if (!auth) {
    const organizationId = request.headers.get("x-organization-id");
    if (organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      });
      
      if (organization) {
        auth = {
          userId: "system",
          organizationId: organization.id,
          organizationName: organization.name || "",
          userRole: "admin",
          userJobRole: "System",
          userEmail: "system@leadflowx.app",
          userName: "System",
        };
      }
    }
  }
  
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
  // Support both session-based and header-based authentication
  let auth = await getAuthContext();
  
  if (!auth) {
    const organizationId = request.headers.get("x-organization-id");
    if (organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      });
      
      if (organization) {
        auth = {
          userId: "system",
          organizationId: organization.id,
          organizationName: organization.name || "",
          userRole: "admin",
          userJobRole: "System",
          userEmail: "system@leadflowx.app",
          userName: "System",
        };
      }
    }
  }
  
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
  // Support both session-based and header-based authentication
  let auth = await getAuthContext();
  
  if (!auth) {
    const organizationId = request.headers.get("x-organization-id");
    if (organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      });
      
      if (organization) {
        auth = {
          userId: "system",
          organizationId: organization.id,
          organizationName: organization.name || "",
          userRole: "admin",
          userJobRole: "System",
          userEmail: "system@leadflowx.app",
          userName: "System",
        };
      }
    }
  }
  
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { id } = body;

  if (id) {
    await prisma.notification.deleteMany({ where: { id, organizationId: auth.organizationId } });
  }

  return NextResponse.json({ deleted: true });
}
