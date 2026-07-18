import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeId, checkRateLimit } from "@/lib/sanitize";
import { ingestLead } from "@/lib/lead-ingest";

/**
 * PUBLIC lead capture endpoint.
 *
 * This is the single backbone for every non-technical capture method:
 * QR codes, link-in-bio pages, and the copy-paste widget all POST here.
 *
 * Security notes:
 *  - Intentionally UNAUTHENTICATED: it is meant to be hit by anonymous
 *    visitors from public pages and third-party sites (the embed widget).
 *  - Hardened with: strict input sanitization, per-org + per-IP rate limits,
 *    a required valid organization, and email de-duplication so it cannot be
 *    used to spam-create leads without bound.
 *  - CORS is enabled (the widget runs on external sites), but only the fields
 *    below are accepted and everything is sanitized before persistence.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  const { orgId: rawOrgId } = await params;
  const organizationId = sanitizeId(rawOrgId);

  if (!organizationId) {
    return NextResponse.json(
      { error: "Invalid capture link" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // ── Rate limiting: protect against abuse of a public endpoint ─────────────
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`capture_ip_${ip}`, 10, 60_000); // 10/min per IP
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again in a minute." },
      { status: 429, headers: CORS_HEADERS }
    );
  }
  const orgLimit = checkRateLimit(`capture_org_${organizationId}`, 100, 60_000); // 100/min per org
  if (!orgLimit.allowed) {
    return NextResponse.json(
      { error: "This form is receiving too many submissions right now." },
      { status: 429, headers: CORS_HEADERS }
    );
  }

  // ── Verify the organization exists (a real capture target) ────────────────
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true },
  });
  if (!organization) {
    return NextResponse.json(
      { error: "Capture link not found" },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  // ── Parse input ───────────────────────────────────────────────────────────
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  // ── Delegate to the canonical ingestion pipeline ──────────────────────────
  // The org is pinned from the URL (never trusted from the body). Public
  // capture may only ever be WEB_FORM or CHAT_WIDGET, so a caller can't spoof
  // a higher-priority source. Missing names fall back rather than erroring.
  try {
    const result = await ingestLead(body, {
      organizationId,
      defaultSource: "WEB_FORM",
      allowedSources: ["WEB_FORM", "CHAT_WIDGET"],
      requireName: false,
      defaultName: "Website Visitor",
      validateCampaign: true,
      newLeadNotificationType: "lead_imported",
    });

    if (!result.ok) {
      // Surface validation errors (e.g. missing email) without leaking internals.
      const message =
        result.httpStatus === 400 ? "A valid email is required" : "Something went wrong. Please try again.";
      return NextResponse.json({ error: message }, { status: result.httpStatus, headers: CORS_HEADERS });
    }

    const httpStatus = result.status === "created" ? 201 : 200;
    return NextResponse.json(
      { success: true, status: result.status, message: "Thanks! We'll be in touch." },
      { status: httpStatus, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("[capture] failed to create lead:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
