import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/sanitize";
import { ingestLead } from "@/lib/lead-ingest";
import { ALLOWED_FIELDS, type FormField } from "@/lib/form-schema";

/**
 * PUBLIC submission endpoint for a customizable lead-capture form.
 *
 * Like /api/capture/[orgId], this is intentionally UNAUTHENTICATED — it's hit
 * by anonymous visitors. It is hardened the same way: per-IP + per-org rate
 * limits, a required active form, and delegation to the canonical ingestLead
 * pipeline (which sanitizes every field and de-dupes by email). The org is
 * pinned from the form record, never trusted from the request body, and the
 * source is forced to WEB_FORM so a caller can't spoof a higher-priority source.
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
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`form_ip_${ip}`, 10, 60_000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again in a minute." },
      { status: 429, headers: CORS_HEADERS },
    );
  }

  const form = await prisma.leadForm.findUnique({ where: { slug } });
  if (!form || !form.isActive) {
    return NextResponse.json(
      { error: "This form is not available." },
      { status: 404, headers: CORS_HEADERS },
    );
  }

  const orgLimit = checkRateLimit(`form_org_${form.organizationId}`, 100, 60_000);
  if (!orgLimit.allowed) {
    return NextResponse.json(
      { error: "This form is receiving too many submissions right now." },
      { status: 429, headers: CORS_HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  // Map submitted values → canonical ingest keys using only the fields the form
  // actually defines. Anything not in the form definition is ignored, and each
  // key is translated through ALLOWED_FIELDS.ingestKey (e.g. message → notes).
  const definedFields: FormField[] = JSON.parse(form.fields);
  const payload: Record<string, unknown> = {};
  for (const field of definedFields) {
    const def = ALLOWED_FIELDS[field.key];
    if (!def) continue;
    const value = body[field.key];
    if (value == null || value === "") {
      // Enforce required fields declared on the form.
      if (field.required) {
        return NextResponse.json(
          { error: `${field.label} is required.` },
          { status: 400, headers: CORS_HEADERS },
        );
      }
      continue;
    }
    payload[def.ingestKey] = value;
  }

  try {
    const result = await ingestLead(payload, {
      organizationId: form.organizationId,
      defaultSource: "WEB_FORM",
      allowedSources: ["WEB_FORM"],
      requireName: false,
      defaultName: "Website Visitor",
      validateCampaign: false,
      newLeadNotificationType: "lead_imported",
    });

    if (!result.ok) {
      const message =
        result.httpStatus === 400
          ? "A valid email is required"
          : "Something went wrong. Please try again.";
      return NextResponse.json({ error: message }, { status: result.httpStatus, headers: CORS_HEADERS });
    }

    // Best-effort submission counter; never block the response on it.
    prisma.leadForm
      .update({ where: { id: form.id }, data: { submissionCount: { increment: 1 } } })
      .catch(() => {});

    const httpStatus = result.status === "created" ? 201 : 200;
    return NextResponse.json(
      { success: true, status: result.status, message: form.successMessage },
      { status: httpStatus, headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error("[form submit] failed:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
