import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ingestLead } from "@/lib/lead-ingest";
import { getAuthContext } from "@/lib/auth";
import { checkRateLimit } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  const rawBody = await request.json().catch(() => null);
  if (!rawBody || typeof rawBody !== "object") {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // ── Resolve the target org EXPLICITLY (SEC-A10) ───────────────────────────
  // The org is NEVER inferred from the payload. This endpoint previously picked
  // the org by company-name match (→ inject into ANY tenant), created a brand
  // new org on a miss (→ unbounded org/row creation, a free-tier budget hit),
  // or fell back to the oldest org (→ yours) — all reachable unauthenticated.
  // Now the org comes from, in order:
  //   1. an authenticated in-app session (e.g. the New Lead modal), or
  //   2. the org's webhook secret — body `token`/`webhookSecret`, or the
  //      `x-webhook-secret` / `x-webhook-token` header (the same secret as the
  //      per-org URL /api/webhook/<secret>).
  // Otherwise the request is rejected. Automation platforms (Make.com, n8n,
  // Facebook/Instagram ads, …) should post to the per-org webhook URL shown in
  // Settings → Integrations, or include that token here.
  let organizationId: string | null = null;

  const auth = await getAuthContext();
  if (auth) {
    organizationId = auth.organizationId;
  } else {
    const headerToken =
      request.headers.get("x-webhook-secret") || request.headers.get("x-webhook-token");
    const bodyToken =
      (typeof rawBody.token === "string" && rawBody.token) ||
      (typeof rawBody.webhookSecret === "string" && rawBody.webhookSecret) ||
      null;
    const token = (headerToken || bodyToken || "").trim();
    if (token) {
      // Per-IP throttle so this endpoint can't be used to brute-force secrets.
      const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
      const ipRl = checkRateLimit(`webhook_token_ip_${ip}`, 30, 60000);
      if (!ipRl.allowed) {
        return NextResponse.json(
          { error: "Rate limit exceeded. Please try again later." },
          { status: 429 },
        );
      }
      const setting = await prisma.appSettings.findFirst({
        where: { key: "webhookSecret", value: token },
      });
      if (setting?.organizationId) organizationId = setting.organizationId;
    }
  }

  if (!organizationId) {
    return NextResponse.json(
      {
        error:
          "This webhook needs to identify your account. Use your personal webhook URL (Settings → Integrations), or include your webhook token.",
      },
      { status: 401 },
    );
  }

  // ── Rate limit per resolved org (SEC-A10) ─────────────────────────────────
  // Keyed on the org, not the caller-supplied `source` (which was rotatable to
  // defeat throttling).
  const rateLimit = checkRateLimit(`webhook_org_${organizationId}`, 100, 60000); // 100/min per org
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please try again later.",
        retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
      },
      { status: 429 },
    );
  }

  // ── Delegate to the canonical ingestion pipeline, org PINNED ──────────────
  // Campaign is validated against the DB, a name is required, and dedup is
  // scoped to the resolved org (never global-by-email).
  const result = await ingestLead(rawBody, {
    organizationId,
    defaultSource: "WEB_FORM",
    requireName: true,
    validateCampaign: true,
    newLeadNotificationType: "new_lead",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.httpStatus });
  }

  if (result.status === "duplicate_rejected") {
    return NextResponse.json({
      status: "duplicate_rejected",
      message: "Lead already exists in advanced stage — sent to duplicates",
      matchedLeadId: result.matchedLeadId,
    });
  }

  if (result.status === "merged") {
    return NextResponse.json({
      status: "merged",
      leadId: result.leadId,
      source: result.source,
      allSources: result.allSources,
      updatedFields: result.updatedFields,
    });
  }

  return NextResponse.json(
    { status: "created", leadId: result.leadId, source: result.source },
    { status: 201 },
  );
}
