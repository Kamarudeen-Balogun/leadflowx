import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { sanitizePlainText } from "@/lib/sanitize";
import { validateFields } from "@/lib/form-schema";

// GET /api/forms/[id] — fetch one form (owner only)
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const form = await prisma.leadForm.findFirst({
    where: { id, organizationId: auth.organizationId },
  });
  if (!form) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ form: { ...form, fields: JSON.parse(form.fields) } });
}

// PATCH /api/forms/[id] — update a form (owner only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  // Scope by org so a caller can't edit another org's form by guessing an id.
  const existing = await prisma.leadForm.findFirst({
    where: { id, organizationId: auth.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) {
    const name = sanitizePlainText(String(body.name)).slice(0, 80).trim();
    if (!name) return NextResponse.json({ error: "Form name is required" }, { status: 400 });
    data.name = name;
  }
  if (body.fields !== undefined) {
    const { fields, error } = validateFields(body.fields);
    if (error) return NextResponse.json({ error }, { status: 400 });
    data.fields = JSON.stringify(fields);
  }
  if (body.description !== undefined) {
    data.description = body.description
      ? sanitizePlainText(String(body.description)).slice(0, 300)
      : null;
  }
  if (body.submitLabel !== undefined) {
    data.submitLabel = sanitizePlainText(String(body.submitLabel)).slice(0, 40) || "Submit";
  }
  if (body.successMessage !== undefined) {
    data.successMessage =
      sanitizePlainText(String(body.successMessage)).slice(0, 200) ||
      "Thanks! We'll be in touch shortly.";
  }
  if (body.accentColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.accentColor))) {
    data.accentColor = String(body.accentColor);
  }
  if (body.isActive !== undefined) {
    data.isActive = Boolean(body.isActive);
  }

  const form = await prisma.leadForm.update({ where: { id }, data });
  return NextResponse.json({ form: { ...form, fields: JSON.parse(form.fields) } });
}

// DELETE /api/forms/[id] — delete a form (owner only)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const existing = await prisma.leadForm.findFirst({
    where: { id, organizationId: auth.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.leadForm.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
