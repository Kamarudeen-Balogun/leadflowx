import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { decrypt } from "@/lib/encryption";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";
import { checkRateLimit } from "@/lib/sanitize";
import { testAiProvider } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { parseProviderInput, toCallConfig } from "@/lib/ai/provider-config";
import type { AiCallConfig } from "@/lib/ai/types";

// POST /api/agents/ai-providers/test — live "Test my AI".
//
// Runs ONE short round-trip against a provider config so the user gets immediate
// green/red feedback. Accepts either a saved provider `id` (key decrypted
// server-side) or an inline, unsaved config (key from the request body).
//
// Guards: owner/admin only, and rate-limited per user so it can't be abused as
// an SSRF/port scanner. User-supplied endpoints go through safeFetch inside
// testAiProvider (+ an explicit assertSafeRequestUrl here) and never reach
// internal infra. The key is never echoed back.

const TEST_TIMEOUT_MS = 15_000;

function canWrite(role: string): boolean {
  return role === "owner" || role === "admin";
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canWrite(auth.userRole)) {
    return NextResponse.json({ error: "Only an owner or admin can test AI providers." }, { status: 403 });
  }

  // Rate-limit: this route makes an outbound request to a user-controlled host,
  // so cap it hard to keep it from becoming a scanner.
  if (!checkRateLimit(`ai_provider_test_${auth.userId}`, 10, 60_000).allowed) {
    return NextResponse.json(
      { ok: false, message: "Too many test attempts — please wait a moment and try again." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));

  // Resolve the config to test: a saved row (by id) or an inline unsaved config.
  let cfg: AiCallConfig;
  let savedId: string | null = null;

  if (typeof body.id === "string" && body.id) {
    const row = await prisma.aiProvider.findFirst({
      where: { id: body.id, organizationId: auth.organizationId },
    });
    if (!row) return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    savedId = row.id;

    let apiKey: string;
    try {
      apiKey = decrypt(row.apiKey);
    } catch {
      return NextResponse.json(
        { ok: false, message: "The saved API key couldn't be read. Re-enter it and save again." },
        { status: 200 },
      );
    }
    cfg = {
      kind: row.provider as AiCallConfig["kind"],
      apiKey,
      baseUrl: row.baseUrl,
      model: row.model,
      temperature: row.temperature,
      maxTokens: row.maxTokens,
      reasoningLevel: (row.reasoningLevel as AiCallConfig["reasoningLevel"]) ?? null,
      azureApiVersion: row.azureApiVersion,
      azureDeployment: row.azureDeployment,
      source: "own",
      label: row.label,
    };
  } else {
    const parsed = parseProviderInput(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!apiKey) return NextResponse.json({ error: "Enter your provider API key to test it." }, { status: 400 });
    cfg = toCallConfig(parsed.value, apiKey);
  }

  // SSRF: validate a user-supplied endpoint up front (safeFetch re-checks at call).
  if (cfg.baseUrl) {
    try {
      await assertSafeRequestUrl(cfg.baseUrl);
    } catch {
      return NextResponse.json(
        {
          ok: false,
          message: "That endpoint isn't allowed — internal and private addresses are blocked for security.",
        },
        { status: 200 },
      );
    }
  }

  const start = Date.now();
  try {
    const { content } = await testAiProvider(cfg, { timeoutMs: TEST_TIMEOUT_MS });
    const latencyMs = Date.now() - start;

    if (savedId) {
      await prisma.aiProvider
        .update({ where: { id: savedId }, data: { lastTestedAt: new Date(), lastTestOk: true } })
        .catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      message: "Connected — your AI responded successfully.",
      latencyMs,
      sample: content.slice(0, 200),
    });
  } catch (error) {
    const latencyMs = Date.now() - start;
    // Raw provider detail is logged inside callAI/logAiFailure; return only the
    // friendly, classified message.
    console.error("[ai-providers/test] failed:", error instanceof Error ? error.message : error);

    if (savedId) {
      await prisma.aiProvider
        .update({ where: { id: savedId }, data: { lastTestedAt: new Date(), lastTestOk: false } })
        .catch(() => {});
    }

    return NextResponse.json({ ok: false, message: friendlyAiError(error), latencyMs });
  }
}
