// Shared validation + normalization for the org AI-provider routes
// (create / update / test). Keeps the CRUD handlers thin and ensures the same
// rules (valid kind, required base URL, tuning bounds) apply everywhere. The API
// key itself is handled by each route (encrypt on write / decrypt on test) — it
// never passes through here except when building a live-call config.

import type { AiCallConfig, AiProviderKind, ReasoningLevel } from "./types";

export const PROVIDER_KINDS: AiProviderKind[] = [
  "openai",
  "anthropic",
  "google",
  "cohere",
  "mistral",
  "azure-openai",
  "custom",
];

export const REASONING_LEVELS: ReasoningLevel[] = ["none", "low", "medium", "high"];

export const PROVIDER_MODES = ["only", "primary", "fallback"] as const;
export type ProviderMode = (typeof PROVIDER_MODES)[number];

export function isProviderKind(v: unknown): v is AiProviderKind {
  return typeof v === "string" && (PROVIDER_KINDS as string[]).includes(v);
}
export function isReasoningLevel(v: unknown): v is ReasoningLevel {
  return typeof v === "string" && (REASONING_LEVELS as string[]).includes(v);
}
export function isProviderMode(v: unknown): v is ProviderMode {
  return typeof v === "string" && (PROVIDER_MODES as readonly string[]).includes(v);
}

/** Kinds with no public vendor default — the user MUST supply a base URL. */
export function requiresBaseUrl(kind: AiProviderKind): boolean {
  return kind === "custom" || kind === "azure-openai";
}

function strOrNull(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}
function numOrNull(v: unknown, min: number, max: number): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}
function intOrNull(v: unknown, min: number, max: number): number | null {
  const n = numOrNull(v, min, max);
  return n === null ? null : Math.round(n);
}

export interface NormalizedProviderInput {
  provider: AiProviderKind;
  label: string | null;
  baseUrl: string | null;
  model: string;
  azureApiVersion: string | null;
  azureDeployment: string | null;
  temperature: number | null;
  maxTokens: number | null;
  reasoningLevel: ReasoningLevel | null;
  mode: ProviderMode;
}

export type ParseResult =
  | { ok: true; value: NormalizedProviderInput }
  | { ok: false; error: string };

/**
 * Validate + normalize a create/update payload. The caller handles the API key
 * (encrypt on write) and, when a base URL is present, SSRF validation via
 * `assertSafeRequestUrl` — this only enforces shape, required fields, and bounds.
 */
export function parseProviderInput(body: Record<string, unknown> | null | undefined): ParseResult {
  const b = body ?? {};
  const provider = b.provider;
  if (!isProviderKind(provider)) return { ok: false, error: "Choose a valid AI provider." };

  const model = typeof b.model === "string" ? b.model.trim() : "";
  if (!model) return { ok: false, error: "Enter the model name for your provider." };

  const baseUrl = strOrNull(b.baseUrl, 500);
  if (requiresBaseUrl(provider) && !baseUrl) {
    return {
      ok: false,
      error:
        provider === "azure-openai"
          ? "Azure OpenAI needs your resource endpoint URL (e.g. https://my-resource.openai.azure.com)."
          : "A custom provider needs its endpoint base URL.",
    };
  }

  return {
    ok: true,
    value: {
      provider,
      label: strOrNull(b.label, 80),
      baseUrl,
      model: model.slice(0, 200),
      azureApiVersion: strOrNull(b.azureApiVersion, 40),
      azureDeployment: strOrNull(b.azureDeployment, 120),
      temperature: numOrNull(b.temperature, 0, 2),
      maxTokens: intOrNull(b.maxTokens, 1, 32000),
      reasoningLevel: isReasoningLevel(b.reasoningLevel) ? b.reasoningLevel : null,
      mode: isProviderMode(b.mode) ? b.mode : "only",
    },
  };
}

/** Build a live-call config from normalized input + a plaintext key (test route). */
export function toCallConfig(input: NormalizedProviderInput, apiKey: string): AiCallConfig {
  return {
    kind: input.provider,
    apiKey,
    baseUrl: input.baseUrl,
    model: input.model,
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    reasoningLevel: input.reasoningLevel,
    azureApiVersion: input.azureApiVersion,
    azureDeployment: input.azureDeployment,
    source: "own",
    label: input.label,
  };
}
