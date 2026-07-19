import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sanitizeString, sanitizePlainText } from "@/lib/sanitize";
import { validateFields, slugify, DEFAULT_FIELDS } from "@/lib/form-schema";
import { randomBytes } from "crypto";

// GET /api/forms — list this org's lead-capture forms
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const forms = await prisma.leadForm.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    forms: forms.map((f) => ({ ...f, fields: JSON.parse(f.fields) })),
  });
}

// POST /api/forms — create a new form
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  const name = sanitizePlainText(String(body.name || "")).slice(0, 80).trim();
  if (!name) {
    return NextResponse.json({ error: "Form name is required" }, { status: 400 });
  }

  // Fields are optional at create time; fall back to a sensible default set.
  const rawFields = body.fields ?? DEFAULT_FIELDS;
  const { fields, error } = validateFields(rawFields);
  if (error) return NextResponse.json({ error }, { status: 400 });

  // Build a unique slug. Slugs are globally unique (public URL), so suffix with
  // random bytes on collision rather than failing the request.
  const base = slugify(name) || "form";
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const existing = await prisma.leadForm.findUnique({ where: { slug } });
    if (!existing) break;
    slug = `${base}-${randomBytes(3).toString("hex")}`;
  }

  const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor || ""))
    ? String(body.accentColor)
    : "#6366F1";

  const form = await prisma.leadForm.create({
    data: {
      organizationId: auth.organizationId,
      name,
      slug,
      description: body.description ? sanitizePlainText(String(body.description)).slice(0, 300) : null,
      fields: JSON.stringify(fields),
      submitLabel: body.submitLabel ? sanitizePlainText(String(body.submitLabel)).slice(0, 40) : "Submit",
      successMessage: body.successMessage
        ? sanitizePlainText(String(body.successMessage)).slice(0, 200)
        : "Thanks! We'll be in touch shortly.",
      accentColor,
      isActive: body.isActive !== false,
    },
  });

  return NextResponse.json({ form: { ...form, fields } }, { status: 201 });
}
