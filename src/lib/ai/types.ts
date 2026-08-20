// Shared types for the provider-agnostic AI layer.
//
// `ChatMessage` is the neutral request shape every caller uses (moved here from
// ai-agent.ts so adapters and callers share one definition). `AiCallConfig` is a
// fully-resolved, ready-to-call provider: the decrypted key lives here in memory
// only — it is never logged, serialized to a response, or sent to Sentry.

export type AiProviderKind =
  | "openai"
  | "anthropic"
  | "google"
  | "cohere"
  | "mistral"
  | "azure-openai"
  | "custom";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Reasoning/thinking effort, mapped per-provider where supported. */
export type ReasoningLevel = "none" | "low" | "medium" | "high";

/**
 * A resolved provider ready to be called. Produced by `resolveAiChain` (from a
 * saved `AiProvider` row or the platform env vars) and consumed by the adapters.
 * `apiKey` is plaintext and MUST stay server-side and out of all logs/responses.
 */
export interface AiCallConfig {
  kind: AiProviderKind;
  apiKey: string;
  /** Override endpoint. Blank ⇒ the adapter's vendor default. */
  baseUrl?: string | null;
  model: string;
  temperature?: number | null;
  maxTokens?: number | null;
  reasoningLevel?: ReasoningLevel | null;
  // Azure OpenAI only.
  azureApiVersion?: string | null;
  azureDeployment?: string | null;
  /** Where this config came from — for transport choice + server logs, never user-facing. */
  source?: "own" | "platform";
  label?: string | null;
}
