/**
 * SSRF-safe outbound HTTP for user/tenant-configured URLs (webhooks, Slack,
 * workflow web-requests). A URL that a customer can set must never be able to
 * reach internal, loopback, link-local, or cloud-metadata endpoints.
 *
 * Enforces http(s) only, blocks private/reserved address ranges (including the
 * cloud metadata IP 169.254.169.254), resolves DNS names and rejects if any
 * resolved address is private, and refuses redirects (a 3xx could bounce us to
 * an internal host). All network calls are bounded by a timeout.
 *
 * Extracted from the workflow engine so every outbound integration shares one
 * hardened implementation.
 */

import { sanitizeUrl } from "./sanitize";

/**
 * True if the literal IP is in a private, loopback, link-local, or otherwise
 * reserved range that a public request should never target.
 */
export function isBlockedIp(ip: string): boolean {
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // loopback
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 169 && b === 254) return true; // link-local + metadata
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64/10
    return false;
  }
  // IPv6 loopback / link-local / unique-local
  const low = ip.toLowerCase();
  if (low === "::1" || low === "::") return true;
  if (low.startsWith("fe80") || low.startsWith("fc") || low.startsWith("fd")) return true;
  if (low.startsWith("::ffff:")) return isBlockedIp(low.slice(7)); // v4-mapped
  return false;
}

export interface SafeUrlOptions {
  /**
   * Exact hostnames that bypass the private-range checks (still http(s) only,
   * still no redirects). Use for known-good integration hosts like
   * `hooks.slack.com` as defense-in-depth — the IP checks otherwise still run.
   */
  allowHosts?: string[];
}

/**
 * Validate and normalize a user-configured URL for outbound requests. Returns
 * the cleaned URL or throws with a human-readable reason.
 */
export async function assertSafeRequestUrl(rawUrl: string, opts: SafeUrlOptions = {}): Promise<string> {
  const clean = sanitizeUrl(rawUrl); // strips javascript:/data:/file:/vbscript:
  if (!clean) throw new Error("Invalid request URL");

  const parsed = new URL(clean);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http(s) URLs are allowed");
  }

  const host = parsed.hostname.toLowerCase();

  // Explicit allowlist bypass for trusted integration hosts.
  const allow = (opts.allowHosts || []).map((h) => h.toLowerCase());
  if (allow.includes(host)) return clean;

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Request to internal host is not allowed");
  }

  // If the host is a literal IP, check it directly. Otherwise resolve it and
  // reject if any resolved address is private/loopback/link-local.
  if (/^[\d.]+$/.test(host) || host.includes(":")) {
    if (isBlockedIp(host.replace(/^\[|\]$/g, ""))) {
      throw new Error("Request to private/loopback address is not allowed");
    }
  } else {
    const dns = await import("dns");
    const { lookup } = dns.promises;
    try {
      const results = await lookup(host, { all: true });
      if (results.some((r) => isBlockedIp(r.address))) {
        throw new Error("Host resolves to a private/loopback address");
      }
    } catch (err: any) {
      if (err?.message?.includes("private")) throw err;
      throw new Error("Could not resolve request host");
    }
  }

  return clean;
}

export interface SafeFetchOptions extends SafeUrlOptions {
  /** Abort the request after this many ms (default 10s). */
  timeoutMs?: number;
}

/**
 * SSRF-guarded fetch: validates the URL, bounds the request with a timeout, and
 * refuses redirects. Callers handle the Response (status, body) themselves.
 */
export async function safeFetch(
  rawUrl: string,
  init: RequestInit = {},
  opts: SafeFetchOptions = {},
): Promise<Response> {
  const url = await assertSafeRequestUrl(rawUrl, opts);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 10_000);
  try {
    return await fetch(url, {
      ...init,
      redirect: "error", // don't let a redirect bounce us to an internal host
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
