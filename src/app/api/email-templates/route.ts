import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sanitizePlainText, sanitizeString } from "@/lib/sanitize";
import { TEMPLATE_STYLES } from "@/lib/email-styles";

// Only allow persisting a style that actually exists; anything else (including
// legacy/removed styles) falls back to the platform default.
function resolveStyle(value: unknown): string {
  const v = typeof value === "string" ? value : "";
  return v in TEMPLATE_STYLES ? v : "professional";
}

// User-owned outreach email templates, scoped to the caller's organization.
// These are the templates a user picks from when composing outreach to a lead
// (distinct from admin-only lifecycle/marketing emails).

interface TemplateRow {
  id: string;
  templateName: string;
  subject: string;
  body: string;
  segment: string;
  style: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Map DB (camelCase) → the snake_case shape the settings UI expects.
function serialize(t: TemplateRow) {
  return {
    id: t.id,
    template_name: t.templateName,
    subject: t.subject,
    body: t.body,
    segment: t.segment,
    style: t.style,
    is_active: t.isActive,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
  };
}

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const templates = await prisma.emailTemplate.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ templates: templates.map(serialize) });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  // Subject is plain text rendered in the UI; body is HTML the user authors and
  // which is later wrapped/sent, so keep its markup but strip injection vectors.
  const templateName = sanitizePlainText(String(body.template_name || "")).slice(0, 80).trim();
  const subject = sanitizePlainText(String(body.subject || "")).slice(0, 200).trim();
  const emailBody = String(body.body || "").trim();
  const segment = sanitizePlainText(String(body.segment || "all")).slice(0, 40) || "all";
  const style = resolveStyle(body.style);

  if (!templateName || !subject || !emailBody) {
    return NextResponse.json(
      { error: "template_name, subject and body are required" },
      { status: 400 },
    );
  }

  try {
    const template = await prisma.emailTemplate.create({
      data: {
        organizationId: auth.organizationId,
        templateName,
        subject,
        body: emailBody,
        segment,
        style,
        isActive: body.is_active ?? true,
      },
    });
    return NextResponse.json({ template: serialize(template), success: true });
  } catch (err: any) {
    // Unique constraint is (organizationId, templateName).
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A template with that name already exists" },
        { status: 409 },
      );
    }
    console.error("[email-templates] create failed:", err?.message);
    return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const id = body.id ? String(body.id) : "";
  if (!id) return NextResponse.json({ error: "Template ID is required" }, { status: 400 });

  // Scope by org so a caller can't edit another org's template by guessing an id.
  const existing = await prisma.emailTemplate.findFirst({
    where: { id, organizationId: auth.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (body.template_name !== undefined) {
    const v = sanitizePlainText(String(body.template_name)).slice(0, 80).trim();
    if (!v) return NextResponse.json({ error: "Name is required" }, { status: 400 });
    data.templateName = v;
  }
  if (body.subject !== undefined) {
    const v = sanitizePlainText(String(body.subject)).slice(0, 200).trim();
    if (!v) return NextResponse.json({ error: "Subject is required" }, { status: 400 });
    data.subject = v;
  }
  if (body.body !== undefined) {
    const v = String(body.body).trim();
    if (!v) return NextResponse.json({ error: "Body is required" }, { status: 400 });
    data.body = v;
  }
  if (body.segment !== undefined) {
    data.segment = sanitizePlainText(String(body.segment)).slice(0, 40) || "all";
  }
  if (body.style !== undefined) {
    data.style = resolveStyle(body.style);
  }
  if (body.is_active !== undefined) {
    data.isActive = Boolean(body.is_active);
  }

  try {
    const template = await prisma.emailTemplate.update({ where: { id }, data });
    return NextResponse.json({ template: serialize(template), success: true });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A template with that name already exists" },
        { status: 409 },
      );
    }
    console.error("[email-templates] update failed:", err?.message);
    return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Template ID is required" }, { status: 400 });

  // deleteMany scoped by org so only the owner's row can be removed.
  const result = await prisma.emailTemplate.deleteMany({
    where: { id, organizationId: auth.organizationId },
  });
  if (result.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
