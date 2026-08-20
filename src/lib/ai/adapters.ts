// Provider adapters — normalize request-building and response-parsing across AI
// vendors so the rest of the app stays provider-agnostic. Five shapes cover all
// seven kinds:
//   openai-compatible  → openai, mistral, custom
//   azure-openai       → azure-openai
//   anthropic          → anthropic
//   google-gemini      → google
//   cohere             → cohere
//
// An adapter ONLY builds the request (url/headers/body) and parses the content
// string out of the JSON response. It performs no I/O — the caller (callAI / the
// test route) chooses the transport (plain fetch vs SSRF-guarded safeFetch) and
// owns retries, timeouts, and error classification. Adapters never log.

import type { AiCallConfig, AiProviderKind, ChatMessage, ReasoningLevel } from "./types";

export interface AiRequest {
  url: string;
  headers: Record<string, string>;
  /** Plain object; the caller JSON.stringifies it. */
  body: Record<string, unknown>;
}

export interface AiAdapter {
  buildRequest(cfg: AiCallConfig, messages: ChatMessage[]): AiRequest;
  parseContent(json: unknown): string;
}

const DEFAULT_MAX_TOKENS = 2048;
const DEFAULT_TEMPERATURE = 0.7;

/** Vendor default API roots (no trailing slash). Azure/custom have none — a base URL is required. */
export const DEFAULT_BASE_URLS: Partial<Record<AiProviderKind, string>> = {
  openai: "https://api.openai.com/v1",
  mistral: "https://api.mistral.ai/v1",
  anthropic: "https://api.anthropic.com",
  google: "https://generativelanguage.googleapis.com",
  cohere: "https://api.cohere.com",
};

function trimSlash(u: string): string {
  return u.replace(/\/+$/, "");
}

function activeReasoning(level?: ReasoningLevel | null): ReasoningLevel | null {
  return level && level !== "none" ? level : null;
}

// Thinking/reasoning token budget by level — used by providers that take an
// explicit budget (Anthropic, Gemini). Kept modest to bound cost/latency.
function reasoningBudget(level: ReasoningLevel): number {
  return level === "high" ? 8000 : level === "medium" ? 4000 : 1024;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

// ── openai-compatible (openai, mistral, custom, and Azure's body/parse) ────────

function buildOpenAiUrl(cfg: AiCallConfig): string {
  const root = trimSlash(cfg.baseUrl || DEFAULT_BASE_URLS[cfg.kind] || "");
  // Idempotent: accept a root ("…/v1") or a full endpoint ("…/chat/completions").
  return root.endsWith("/chat/completions") ? root : `${root}/chat/completions`;
}

function openAiBody(cfg: AiCallConfig, messages: ChatMessage[]): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: cfg.model,
    messages,
    temperature: cfg.temperature ?? DEFAULT_TEMPERATURE,
    max_tokens: cfg.maxTokens ?? DEFAULT_MAX_TOKENS,
  };
  const level = activeReasoning(cfg.reasoningLevel);
  // OpenAI reasoning models accept `reasoning_effort`; only sent when the user
  // opts in (non-reasoning models ignore/deprioritize it or 400 — that surfaces
  // as a friendly bad_request telling them to check the model/settings).
  if (level) body.reasoning_effort = level;
  return body;
}

function parseOpenAiContent(json: unknown): string {
  const j = obj(json);
  const choice = obj(arr(j.choices)[0]);
  const message = obj(choice.message);
  return typeof message.content === "string" ? message.content : "";
}

const openAiAdapter: AiAdapter = {
  buildRequest(cfg, messages) {
    return {
      url: buildOpenAiUrl(cfg),
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      body: openAiBody(cfg, messages),
    };
  },
  parseContent: parseOpenAiContent,
};

// ── azure-openai (OpenAI body/parse, different URL + auth header) ──────────────

const azureAdapter: AiAdapter = {
  buildRequest(cfg, messages) {
    const root = trimSlash(cfg.baseUrl || "");
    const deployment = cfg.azureDeployment || cfg.model;
    const version = cfg.azureApiVersion || "2024-06-01";
    const url = `${root}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(version)}`;
    return {
      url,
      headers: { "api-key": cfg.apiKey }, // Azure uses api-key, not Bearer
      body: openAiBody(cfg, messages),
    };
  },
  parseContent: parseOpenAiContent,
};

// ── anthropic (Messages API) ──────────────────────────────────────────────────

const anthropicAdapter: AiAdapter = {
  buildRequest(cfg, messages) {
    const root = trimSlash(cfg.baseUrl || DEFAULT_BASE_URLS.anthropic!);
    // Anthropic takes `system` as a top-level field, not a message role.
    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const turns = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role, content: m.content }));

    const level = activeReasoning(cfg.reasoningLevel);
    let maxTokens = cfg.maxTokens ?? DEFAULT_MAX_TOKENS;
    const body: Record<string, unknown> = { model: cfg.model, messages: turns };
    if (system) body.system = system;

    if (level) {
      const budget = reasoningBudget(level);
      // budget_tokens must be < max_tokens; ensure headroom for the answer.
      maxTokens = Math.max(maxTokens, budget + 1024);
      body.thinking = { type: "enabled", budget_tokens: budget };
      // Extended thinking requires temperature = 1 (default) — omit any override.
    } else if (cfg.temperature != null) {
      body.temperature = cfg.temperature;
    }
    body.max_tokens = maxTokens;

    return {
      url: `${root}/v1/messages`,
      headers: { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" },
      body,
    };
  },
  parseContent(json) {
    const j = obj(json);
    const blocks = arr(j.content);
    // With thinking enabled the first block is a `thinking` block — take the text.
    const textBlock = blocks.map(obj).find((b) => b.type === "text") ?? obj(blocks[0]);
    return typeof textBlock.text === "string" ? textBlock.text : "";
  },
};

// ── google-gemini (generateContent) ───────────────────────────────────────────

const geminiAdapter: AiAdapter = {
  buildRequest(cfg, messages) {
    const root = trimSlash(cfg.baseUrl || DEFAULT_BASE_URLS.google!);
    const url = `${root}/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`;

    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

    const generationConfig: Record<string, unknown> = {
      temperature: cfg.temperature ?? DEFAULT_TEMPERATURE,
      maxOutputTokens: cfg.maxTokens ?? DEFAULT_MAX_TOKENS,
    };
    const level = activeReasoning(cfg.reasoningLevel);
    if (level) generationConfig.thinkingConfig = { thinkingBudget: reasoningBudget(level) };

    const body: Record<string, unknown> = { contents, generationConfig };
    if (system) body.systemInstruction = { parts: [{ text: system }] };

    // Key goes in a header (x-goog-api-key) rather than the querystring so it
    // never lands in a URL that could be logged.
    return { url, headers: { "x-goog-api-key": cfg.apiKey }, body };
  },
  parseContent(json) {
    const j = obj(json);
    const candidate = obj(arr(j.candidates)[0]);
    const content = obj(candidate.content);
    const parts = arr(content.parts).map(obj);
    // Skip any `thought` parts; concatenate the text parts.
    return parts
      .filter((p) => p.thought !== true && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("");
  },
};

// ── cohere (v2 chat) ──────────────────────────────────────────────────────────

const cohereAdapter: AiAdapter = {
  buildRequest(cfg, messages) {
    const root = trimSlash(cfg.baseUrl || DEFAULT_BASE_URLS.cohere!);
    return {
      url: `${root}/v2/chat`,
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
      body: {
        model: cfg.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        temperature: cfg.temperature ?? DEFAULT_TEMPERATURE,
        max_tokens: cfg.maxTokens ?? DEFAULT_MAX_TOKENS,
      },
    };
  },
  parseContent(json) {
    const j = obj(json);
    const message = obj(j.message);
    const blocks = arr(message.content).map(obj);
    const textBlock = blocks.find((b) => b.type === "text") ?? blocks[0] ?? {};
    return typeof textBlock.text === "string" ? textBlock.text : "";
  },
};

const ADAPTERS: Record<AiProviderKind, AiAdapter> = {
  openai: openAiAdapter,
  mistral: openAiAdapter,
  custom: openAiAdapter,
  "azure-openai": azureAdapter,
  anthropic: anthropicAdapter,
  google: geminiAdapter,
  cohere: cohereAdapter,
};

export function getAdapter(kind: AiProviderKind): AiAdapter {
  return ADAPTERS[kind] ?? openAiAdapter;
}

/**
 * True when a config's endpoint must go through the SSRF guard: any user-supplied
 * base URL (custom/azure/self-hosted). Vendor defaults are public hosts and the
 * operator-set platform config is trusted, so those use plain fetch.
 */
export function requiresSsrfGuard(cfg: AiCallConfig): boolean {
  return cfg.source !== "platform" && !!cfg.baseUrl;
}
