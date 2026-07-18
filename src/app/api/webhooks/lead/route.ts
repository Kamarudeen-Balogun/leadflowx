import { NextRequest, NextResponse } from "next/server";
import { ingestLead } from "@/lib/lead-ingest";
import { checkRateLimit } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  const rawBody = await request.json();

  // ── Identify source (for rate-limit keying only) ─────────────────────────
  // Accepts source from body or defaults to WEB_FORM.
  // Make.com scenarios pass source explicitly per scenario type.
  const sourceId = (rawBody.source || "WEB_FORM").toUpperCase().replace(/\s+/g, "_");

  // ── Rate limiting by source ──────────────────────────────────────────────
  const rateLimitKey = `webhook_${sourceId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 100, 60000); // 100 requests per minute per source
  if (!rateLimit.allowed) {
    return NextResponse.json({
      error: "Rate limit exceeded. Please try again later.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
    }, { status: 429 });
  }

  // ── Delegate to the canonical ingestion pipeline ──────────────────────────
  // Global webhook: no forced org (resolved/created from company), campaign is
  // validated against the DB, and a name is required.
  const result = await ingestLead(rawBody, {
    defaultSource: "WEB_FORM",
    requireName: true,
    validateCampaign: true,
    newLeadNotificationType: "new_lead",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error, source: sourceId }, { status: result.httpStatus });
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

  return NextResponse.json({ status: "created", leadId: result.leadId, source: result.source }, { status: 201 });
}
