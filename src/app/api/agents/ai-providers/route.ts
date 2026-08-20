import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";
import { isPlatformAiConfigured } from "@/lib/ai-agent";
import { parseProviderInput } from "@/lib/ai/provider-config";

// Org AI providers — bring-your-own-AI config (Agents → AI Engine).
//
// Security posture:
//  • Reads are scoped to the caller's org and NEVER include the API key — only a
//    masked keyLast4 + hasKey flag (Prisma `select` omits apiKey entirely).
//  • Writes (POST here, PUT/DELETE in [id]) require owner/admin. `userRole` is the
//    org-scoped role from getAuthContext — do NOT use requireAdmin (platform-only).
//  • The key is encrypted at rest (AES-256-CBC, src/lib/encryption.ts). Plaintext
//    exists only transiently server-side at create/test/call time.
//  • A user-supplied base URL is validated with assertSafeRequestUrl (SSRF) before
//    it is ever stored, and again via safeFetch at call/test time.

// Fields safe to return to the client (everything EXCEPT the encrypted apiKey).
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

// GET — list this org's providers (masked) + platform availability.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await prisma.aiProvider.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    select: PUBLIC_SELECT,
  });

  const providers = rows.map((r) => ({ ...r, hasKey: Boolean(r.keyLast4) }));

  return NextResponse.json({
    providers,
    platformConfigured: isPlatformAiConfigured(),
    canManage: canWrite(auth.userRole),
  });
}

// POST — create a provider and make it the org's single active one.
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(auth.userRole)) {
    return NextResponse.json({ error: "Only an owner or admin can manage AI providers." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = parseProviderInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const input = parsed.value;

  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!apiKey) return NextResponse.json({ error: "Enter your provider API key." }, { status: 400 });

  // SSRF: a user-supplied endpoint must resolve to a public host before we store it.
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

  // Single active provider per org: this new one becomes active, others stand down.
  const created = await prisma.$transaction(async (tx) => {
    await tx.aiProvider.updateMany({
      where: { organizationId: auth.organizationId, isActive: true },
      data: { isActive: false },
    });
    return tx.aiProvider.create({
      data: {
        organizationId: auth.organizationId,
        provider: input.provider,
        label: input.label,
        apiKey: encrypt(apiKey),
        keyLast4: apiKey.slice(-4),
        baseUrl: input.baseUrl,
        model: input.model,
        azureApiVersion: input.azureApiVersion,
        azureDeployment: input.azureDeployment,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        reasoningLevel: input.reasoningLevel,
        mode: input.mode,
        isActive: true,
      },
      select: PUBLIC_SELECT,
    });
  });

  return NextResponse.json({ provider: { ...created, hasKey: Boolean(created.keyLast4) } }, { status: 201 });
}
