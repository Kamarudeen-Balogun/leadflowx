import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sanitizePlainText, sanitizeHexColor } from "@/lib/sanitize";
import { TEMPLATE_STYLES, isSafeHeader } from "@/lib/email-styles";
import { isPaidPlan } from "@/lib/branding";
import { getFreeBrandedSendsRemaining, FREE_CUSTOM_STYLED_SEND_LIMIT } from "@/lib/trial-branding";

// Allow a preset style, or "custom" when the caller supplies a custom color set.
// Anything else (legacy/removed styles) falls back to the platform default.
function resolveStyle(value: unknown): string {
  const v = typeof value === "string" ? value : "";
  if (v === "custom") return "custom";
  return v in TEMPLATE_STYLES ? v : "professional";
}

// A hex color, normalized to 6 digits (or null). sanitizeHexColor accepts
// 3/6/8-digit; we keep only 6-digit for the email renderer's validators.
function toHex(value: unknown): string | null {
  const s = sanitizeHexColor(typeof value === "string" ? value : "");
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : null;
}

// The header may be a hex or a conservative linear-gradient(...) string. Validate
// with the renderer's own isSafeHeader (imported, not re-declared) so the save
// allow-list can never drift from what wrapEmailHTML will actually accept.
function toHeader(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return isSafeHeader(t) ? t : null;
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
  customHeader: string | null;
  customAccent: string | null;
  customBg: string | null;
  customText: string | null;
  customButton: string | null;
  isDefault: boolean;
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
    custom_header: t.customHeader,
    custom_accent: t.customAccent,
    custom_bg: t.customBg,
    custom_text: t.customText,
    custom_button: t.customButton,
    is_default: t.isDefault,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
  };
}

// Pull + validate the five custom color fields from a request body.
function readCustomColors(body: Record<string, unknown>) {
  return {
    customHeader: toHeader(body.custom_header),
    customAccent: toHex(body.custom_accent),
    customBg: toHex(body.custom_bg),
    customText: toHex(body.custom_text),
    customButton: toHex(body.custom_button),
  };
}

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [templates, org] = await Promise.all([
    prisma.emailTemplate.findMany({
      where: { organizationId: auth.organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.organization.findUnique({
      where: { id: auth.organizationId },
      select: {
        plan: true,
        subscriptionEndsAt: true,
        name: true,
        brandLogoUrl: true,
        brandColor: true,
      },
    }),
  ]);

  // Custom styles + logo are unlimited for paid orgs; non-paid orgs get a
  // lifetime demo allowance (see trial-branding.ts). Surface both so the editor
  // can show a meter and gate the "Custom" style for exhausted free orgs.
  const paid = !!org && isPaidPlan(org);
  const customStyledSendsRemaining = paid
    ? null // unlimited
    : await getFreeBrandedSendsRemaining(auth.organizationId);

  return NextResponse.json({
    templates: templates.map(serialize),
    paid,
    customStyledSendLimit: FREE_CUSTOM_STYLED_SEND_LIMIT,
    customStyledSendsRemaining,
    // Org branding so the template editor's live preview matches a real send
    // (logo + brand name in the header, accent color). The preview also uses
    // `paid`/`customStyledSendsRemaining` to fall back to the platform look when
    // a free org has exhausted its demo allowance.
    brandName: org?.name || null,
    brandLogoUrl: org?.brandLogoUrl || null,
    brandColor: org?.brandColor || null,
  });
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

  const colors = readCustomColors(body);
  const isDefault = Boolean(body.is_default);

  try {
    // Setting a template as default must clear the flag on the org's other
    // templates so exactly one default ever exists — do both atomically.
    const create = prisma.emailTemplate.create({
      data: {
        organizationId: auth.organizationId,
        templateName,
        subject,
        body: emailBody,
        segment,
        style,
        isActive: body.is_active ?? true,
        ...colors,
        isDefault,
      },
    });
    const template = isDefault
      ? (
          await prisma.$transaction([
            prisma.emailTemplate.updateMany({
              where: { organizationId: auth.organizationId, isDefault: true },
              data: { isDefault: false },
            }),
            create,
          ])
        )[1]
      : await create;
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
  // Custom colors: each field is set (validated) or explicitly cleared to null
  // when the key is present. Absent keys are left untouched.
  for (const [bodyKey, col] of [
    ["custom_header", "customHeader"],
    ["custom_accent", "customAccent"],
    ["custom_bg", "customBg"],
    ["custom_text", "customText"],
    ["custom_button", "customButton"],
  ] as const) {
    if (body[bodyKey] !== undefined) {
      data[col] = col === "customHeader" ? toHeader(body[bodyKey]) : toHex(body[bodyKey]);
    }
  }

  const makeDefault = body.is_default === true;
  if (body.is_default !== undefined) {
    data.isDefault = Boolean(body.is_default);
  }

  try {
    const update = prisma.emailTemplate.update({ where: { id }, data });
    // Promoting this template to default clears the flag on its siblings.
    const template = makeDefault
      ? (
          await prisma.$transaction([
            prisma.emailTemplate.updateMany({
              where: { organizationId: auth.organizationId, isDefault: true, id: { not: id } },
              data: { isDefault: false },
            }),
            update,
          ])
        )[1]
      : await update;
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
