import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";
import { WEBHOOK_EVENTS } from "@/lib/outbound-webhooks";

function sanitizeEvents(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((e): e is string => typeof e === "string")
    .filter((e) => (WEBHOOK_EVENTS as readonly string[]).includes(e));
}

// PATCH /api/integrations/webhooks/[id] — update url / events / active state.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;

  const existing = await prisma.webhookEndpoint.findFirst({
    where: { id, organizationId: auth.organizationId },
    select: { id: true },
  });
  if (!existing) return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data: { url?: string; events?: string; isActive?: boolean } = {};

  if (typeof body.url === "string") {
    try {
      data.url = await assertSafeRequestUrl(body.url.trim());
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message || "Invalid URL." }, { status: 400 });
    }
  }
  if (body.events !== undefined) {
    const events = sanitizeEvents(body.events);
    if (events.length === 0) {
      return NextResponse.json({ error: "Select at least one event." }, { status: 400 });
    }
    data.events = JSON.stringify(events);
  }
  if (typeof body.isActive === "boolean") {
    data.isActive = body.isActive;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  await prisma.webhookEndpoint.update({ where: { id }, data });
  return NextResponse.json({ status: "saved" });
}

// DELETE /api/integrations/webhooks/[id] — remove an endpoint.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;

  const existing = await prisma.webhookEndpoint.findFirst({
    where: { id, organizationId: auth.organizationId },
    select: { id: true },
  });
  if (!existing) return NextResponse.json({ error: "Endpoint not found" }, { status: 404 });

  await prisma.webhookEndpoint.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
