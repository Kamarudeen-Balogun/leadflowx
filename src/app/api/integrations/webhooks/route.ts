import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { checkRateLimit } from "@/lib/sanitize";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";
import { WEBHOOK_EVENTS } from "@/lib/outbound-webhooks";

// Serialize an endpoint for the client. Never leaks the signing secret.
function serialize(e: {
  id: string;
  url: string;
  events: string;
  isActive: boolean;
  lastStatus: number | null;
  lastDeliveryAt: Date | null;
  createdAt: Date;
}) {
  let events: string[] = [];
  try {
    const parsed = JSON.parse(e.events || "[]");
    if (Array.isArray(parsed)) events = parsed;
  } catch {
    /* ignore */
  }
  return {
    id: e.id,
    url: e.url,
    events,
    isActive: e.isActive,
    lastStatus: e.lastStatus,
    lastDeliveryAt: e.lastDeliveryAt,
    createdAt: e.createdAt,
  };
}

function sanitizeEvents(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((e): e is string => typeof e === "string")
    .filter((e) => (WEBHOOK_EVENTS as readonly string[]).includes(e));
}

// GET /api/integrations/webhooks — list this org's endpoints.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ endpoints: endpoints.map(serialize), events: WEBHOOK_EVENTS });
}

// POST /api/integrations/webhooks — register a new endpoint. Returns the signing
// secret ONCE (it's stored encrypted and never returned again).
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!checkRateLimit(`integrations_webhooks_${auth.organizationId}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  const events = sanitizeEvents(body.events);

  if (!rawUrl) return NextResponse.json({ error: "A URL is required." }, { status: 400 });
  if (events.length === 0) {
    return NextResponse.json({ error: "Select at least one event to subscribe to." }, { status: 400 });
  }

  // Reject SSRF-unsafe URLs (internal/loopback/metadata) up front so bad configs
  // never get stored. The dispatcher re-checks on every delivery too.
  let cleanUrl: string;
  try {
    cleanUrl = await assertSafeRequestUrl(rawUrl);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Invalid URL." }, { status: 400 });
  }

  const count = await prisma.webhookEndpoint.count({ where: { organizationId: auth.organizationId } });
  if (count >= 20) {
    return NextResponse.json({ error: "You've reached the maximum of 20 webhook endpoints." }, { status: 400 });
  }

  const secret = crypto.randomBytes(32).toString("hex");
  const endpoint = await prisma.webhookEndpoint.create({
    data: {
      organizationId: auth.organizationId,
      url: cleanUrl,
      secret: encrypt(secret),
      events: JSON.stringify(events),
      isActive: true,
    },
  });

  // The plaintext secret is shown exactly once so the user can configure their
  // receiver's signature verification.
  return NextResponse.json({ endpoint: serialize(endpoint), secret }, { status: 201 });
}
