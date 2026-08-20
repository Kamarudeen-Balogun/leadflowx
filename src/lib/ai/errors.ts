// Typed, friendly AI errors.
//
// The whole point of this module: a failed AI call must surface a short, human
// sentence to the user ("Your AI provider rejected the API key…") while the raw
// provider response (which may be JSON, HTML, or a stack trace) goes ONLY to the
// server log. `AiError.userMessage` is always safe to return in an API response
// or render in a Toast; the raw detail is kept in `.message` for logging and is
// never surfaced to the client by any of our routes.

import type { AiProviderKind } from "./types";

export type AiErrorCode =
  | "not_configured"
  | "auth"
  | "quota"
  | "rate_limit"
  | "bad_request"
  | "timeout"
  | "server"
  | "blocked_endpoint"
  | "network"
  | "empty";

const USER_MESSAGES: Record<AiErrorCode, string> = {
  not_configured: "AI isn't set up yet. Add your provider in Agents → AI Engine.",
  auth: "Your AI provider rejected the API key. Check it in Agents → AI Engine.",
  quota: "Your AI account is out of credits or needs billing set up.",
  rate_limit: "Your AI provider is rate-limiting requests — try again in a moment.",
  bad_request:
    "The AI rejected the request — this is often an unsupported model name or setting. Check your model in Agents → AI Engine.",
  timeout: "The AI took too long to respond. Please try again.",
  server: "Your AI provider had a temporary error — please try again shortly.",
  blocked_endpoint: "That endpoint isn't allowed — internal and private addresses are blocked for security.",
  network: "Couldn't reach the AI endpoint. Check the base URL and try again.",
  empty: "The AI returned an empty response. Please try again.",
};

export class AiError extends Error {
  readonly code: AiErrorCode;
  /** Short, safe-to-display sentence. Return THIS to clients, never `.message`. */
  readonly userMessage: string;
  /** Upstream HTTP status, when the failure came from a response. */
  readonly status?: number;
  /** Whether retrying the SAME provider could plausibly help (transient only). */
  readonly retryable: boolean;

  constructor(code: AiErrorCode, opts: { status?: number; detail?: string; cause?: unknown } = {}) {
    // `.message` carries the raw detail for server logs; it is intentionally the
    // verbose value, so it must never be sent to a client — use `userMessage`.
    super(opts.detail ? `[${code}] ${opts.detail}` : code);
    this.name = "AiError";
    this.code = code;
    this.userMessage = USER_MESSAGES[code];
    this.status = opts.status;
    this.retryable = code === "server" || code === "timeout" || code === "network";
    if (opts.cause !== undefined) (this as { cause?: unknown }).cause = opts.cause;
  }
}

/** Type guard so callers can branch without importing the class shape everywhere. */
export function isAiError(e: unknown): e is AiError {
  return e instanceof AiError;
}

/**
 * Friendly message for anything thrown near an AI call. `AiError` passes through;
 * everything else gets a safe generic sentence. Use in route `catch` blocks:
 *   return NextResponse.json({ error: friendlyAiError(e) }, { status: 502 });
 */
export function friendlyAiError(e: unknown): string {
  if (isAiError(e)) return e.userMessage;
  return "Something went wrong with the AI. Please try again.";
}

/**
 * Map an upstream HTTP failure to a typed AiError. `rawBody` is the response body
 * (used only to disambiguate quota-vs-rate-limit and for the logged detail — it
 * is NOT shown to users).
 */
export function classifyAiFailure(
  status: number | undefined,
  rawBody: string,
  _providerKind?: AiProviderKind,
): AiError {
  const body = rawBody || "";
  if (status === undefined) return new AiError("network", { detail: body });

  if (status === 401 || status === 403) return new AiError("auth", { status, detail: body });
  if (status === 402) return new AiError("quota", { status, detail: body });
  if (status === 429) {
    // Several providers overload 429 for "out of credits" as well as throttling.
    if (/insufficient_quota|out of credits|billing|payment|exceeded your current quota/i.test(body)) {
      return new AiError("quota", { status, detail: body });
    }
    return new AiError("rate_limit", { status, detail: body });
  }
  if (status === 400) {
    if (/insufficient_quota|billing/i.test(body)) return new AiError("quota", { status, detail: body });
    return new AiError("bad_request", { status, detail: body });
  }
  if (status >= 500) return new AiError("server", { status, detail: body });
  // Other 4xx (404 model-not-found, 405, 422, …) — a request-shape problem.
  return new AiError("bad_request", { status, detail: body });
}

/**
 * Map a thrown error (fetch reject, abort, SSRF guard) to a typed AiError.
 * Recognizes the exact reasons `safe-fetch`/`assertSafeRequestUrl` throw so a
 * blocked internal endpoint reads as `blocked_endpoint`, not a generic failure.
 */
export function classifyThrownAiError(err: unknown): AiError {
  if (isAiError(err)) return err;
  const e = err as { name?: string; message?: string } | null;
  if (e?.name === "AbortError") return new AiError("timeout", { detail: e?.message, cause: err });
  const msg = e?.message || String(err);
  if (
    /private|loopback|link-local|internal host|is not allowed|Only http\(s\)|resolve request host|Invalid request URL|metadata/i.test(
      msg,
    )
  ) {
    return new AiError("blocked_endpoint", { detail: msg, cause: err });
  }
  return new AiError("network", { detail: msg, cause: err });
}

/**
 * Redact anything key-shaped before logging. The response body rarely contains
 * the key, but a mis-configured proxy could echo the Authorization header — so
 * scrub Bearer tokens, `sk-…`/`AIza…` keys, and api-key fields, then truncate.
 */
export function redactSecrets(input: string, max = 600): string {
  return (input || "")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1[redacted]")
    .replace(/\b(sk|rk|xai|gsk)-[A-Za-z0-9._\-]{6,}/g, "$1-[redacted]")
    .replace(/\bAIza[A-Za-z0-9._\-]{6,}/g, "AIza[redacted]")
    .replace(/("?(?:api[-_]?key|x-api-key|authorization|x-goog-api-key)"?\s*[:=]\s*"?)[^\s"',}]+/gi, "$1[redacted]")
    .slice(0, max);
}

/**
 * Standard server-side log for an AI failure: classified code + status + a
 * redacted, truncated detail. Never logs the config's key (it is not passed in).
 */
export function logAiFailure(context: string, err: AiError): void {
  console.error(
    `[ai] ${context} failed: code=${err.code}${err.status ? ` status=${err.status}` : ""} detail=${redactSecrets(
      err.message,
    )}`,
  );
}
