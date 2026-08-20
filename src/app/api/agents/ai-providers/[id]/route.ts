import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";
import { parseProviderInput } from "@/lib/ai/provider-config";

// Update / delete a single org AI provider. Owner/admin only; every row is
// org-scoped so one org can never touch another's provider. See ../route.ts for
// the full security posture. The encrypted key is only ever re-written when a new
// key is supplied — a blank apiKey on edit keeps the stored one (mirrors
// email-setup, which never reloads a saved secret into the form).

const PUBLIC_SELECT = {
  id: true,
  provider: true,
  label: true,
  keyLast4: true,
  baseUrl: true,
  model: true,
  azureApiVersion: true,
  azureDeployment: true,
  temperature: true,
  maxTokens: true,
  reasoningLevel: true,
  mode: true,
  isActive: true,
  lastTestedAt: true,
  lastTestOk: true,
  createdAt: true,
  updatedAt: true,
} as const;

function canWrite(role: string): boolean {
  return role === "owner" || role === "admin";
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(auth.userRole)) {
    return NextResponse.json({ error: "Only an owner or admin can manage AI providers." }, { status: 403 });
  }

  const { id } = await params;
  const existing = await prisma.aiProvider.findFirst({
    where: { id, organizationId: auth.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Provider not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const parsed = parseProviderInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const input = parsed.value;

  if (input.baseUrl) {
    try {
      await assertSafeRequestUrl(input.baseUrl);
    } catch {
      return NextResponse.json(
        { error: "That endpoint isn't allowed — internal and private addresses are blocked for security." },
        { status: 400 },
      );
    }
  }

  // Key: only re-encrypt when a fresh, non-empty key is supplied; blank keeps it.
  const newKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const keyFields = newKey ? { apiKey: encrypt(newKey), keyLast4: newKey.slice(-4) } : {};

  // isActive: explicit true activates this row (and stands the others down);
  // explicit false deactivates; omitted keeps the current state.
  const wantsActive = typeof body.isActive === "boolean" ? body.isActive : existing.isActive;

  const updated = await prisma.$transaction(async (tx) => {
    if (wantsActive) {
      await tx.aiProvider.updateMany({
        where: { organizationId: auth.organizationId, isActive: true, NOT: { id } },
        data: { isActive: false },
      });
    }
    return tx.aiProvider.update({
      where: { id },
      data: {
        provider: input.provider,
        label: input.label,
        baseUrl: input.baseUrl,
        model: input.model,
        azureApiVersion: input.azureApiVersion,
        azureDeployment: input.azureDeployment,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        reasoningLevel: input.reasoningLevel,
        mode: input.mode,
        isActive: wantsActive,
        ...keyFields,
      },
      select: PUBLIC_SELECT,
    });
  });

  return NextResponse.json({ provider: { ...updated, hasKey: Boolean(updated.keyLast4) } });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(auth.userRole)) {
    return NextResponse.json({ error: "Only an owner or admin can manage AI providers." }, { status: 403 });
  }

  const { id } = await params;
  // deleteMany scoped to the org: a no-op (count 0) for a foreign/nonexistent id,
  // so we never leak whether another org's id exists.
  const result = await prisma.aiProvider.deleteMany({
    where: { id, organizationId: auth.organizationId },
  });
  if (result.count === 0) return NextResponse.json({ error: "Provider not found" }, { status: 404 });

  return NextResponse.json({ success: true });
}
