/**
 * Rate Limiting Utility for LeadFlowX
 * Uses Upstash Redis for distributed rate limiting
 */

import { NextRequest } from 'next/server';
import { cacheIncr, cacheTTL, isRedisConfigured } from './cache';
import { checkRateLimit as checkRateLimitMemory } from './sanitize';

export interface RateLimitConfig {
  /** Time window in milliseconds */
  windowMs: number;
  /** Maximum requests allowed in the window */
  max: number;
  /** Key prefix for Redis */
  keyPrefix?: string;
  /** Skip rate limiting for certain conditions */
  skip?: (request: NextRequest) => boolean | Promise<boolean>;
}

export interface RateLimitResult {
  /** Whether the request is allowed */
  success: boolean;
  /** Remaining requests in the window */
  remaining: number;
  /** Seconds until the window resets */
  reset: number;
  /** Current request count */
  current: number;
  /** Rate limit headers */
  headers: Headers;
}

/**
 * Get client IP from request
 */
export function getClientIp(request: NextRequest): string {
  // SEC-A16: prefer platform-set headers that the client cannot spoof. On Vercel
  // `x-vercel-forwarded-for` and `x-real-ip` are written by the edge from the
  // real TCP peer. The LEFTMOST value of a raw `x-forwarded-for` is attacker-
  // settable (a client can prepend a bogus hop; the platform only appends), so
  // trusting it first let an attacker rotate it to mint unlimited rate-limit
  // buckets and bypass the limit entirely. Use raw XFF only as a last resort.
  const vercelIp = request.headers.get('x-vercel-forwarded-for');
  if (vercelIp) {
    return vercelIp.split(',')[0].trim();
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }

  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }

  // Fallback
  return 'unknown';
}

/**
 * Create rate limit headers
 */
function createRateLimitHeaders(
  limit: number,
  remaining: number,
  reset: number
): Headers {
  const headers = new Headers();
  headers.set('X-RateLimit-Limit', String(limit));
  headers.set('X-RateLimit-Remaining', String(remaining));
  headers.set('X-RateLimit-Reset', String(reset));
  return headers;
}

/**
 * Rate limit a request
 */
export async function rateLimit(
  request: NextRequest,
  config: RateLimitConfig = { windowMs: 60000, max: 100 }
): Promise<RateLimitResult> {
  const { windowMs, max, keyPrefix = 'ratelimit', skip } = config;

  // Check if should skip rate limiting
  if (skip) {
    const shouldSkip = await skip(request);
    if (shouldSkip) {
      return {
        success: true,
        remaining: max,
        reset: Math.ceil(windowMs / 1000),
        current: 0,
        headers: createRateLimitHeaders(max, max, Math.ceil(windowMs / 1000)),
      };
    }
  }

  const ip = getClientIp(request);
  const key = `${keyPrefix}:${ip}`;

  // SEC-A16: if Redis isn't configured, fall back to the in-memory limiter
  // rather than allowing everything through. In-memory is per-instance (not
  // shared across serverless invocations), so it's weaker than Redis — but it
  // is NOT fail-open: a single instance still enforces the ceiling, so a burst
  // hitting one warm lambda is throttled instead of waved through.
  if (!isRedisConfigured()) {
    const mem = checkRateLimitMemory(key, max, windowMs);
    const reset = Math.max(0, Math.ceil((mem.resetTime - Date.now()) / 1000));
    return {
      success: mem.allowed,
      remaining: mem.remaining,
      reset,
      current: max - mem.remaining,
      headers: createRateLimitHeaders(max, mem.remaining, reset),
    };
  }

  // Increment counter
  const current = await cacheIncr(key, Math.ceil(windowMs / 1000));
  
  // Get TTL for reset time
  const ttl = await cacheTTL(key);
  const remaining = Math.max(0, max - current);
  const reset = ttl > 0 ? ttl : Math.ceil(windowMs / 1000);

  const headers = createRateLimitHeaders(max, remaining, reset);

  return {
    success: current <= max,
    remaining,
    reset,
    current,
    headers,
  };
}

/**
 * Distributed, key-based rate limit for sensitive low-QPS endpoints
 * (emailing a code, signup, password reset, etc.).
 *
 * Unlike `rateLimit` above — which is IP-keyed and middleware-oriented — this
 * takes an ARBITRARY key (e.g. `deletion-code:${userId}`) so limits can be
 * per-user / per-org, and it mirrors the shape of the in-memory
 * `checkRateLimit` from `@/lib/sanitize` so callers can swap one for the other.
 *
 * Backed by Upstash for accuracy across serverless instances. If Redis isn't
 * configured, or a Redis call fails, it FALLS BACK to the in-memory limiter —
 * so protection is never fully fail-open and a Redis hiccup never 500s a user.
 * Reserve this for low-frequency routes: every call is an Upstash round-trip.
 */
export async function checkRateLimitDistributed(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
  if (isRedisConfigured()) {
    try {
      // Single Upstash command per check (incr, +expire on the first hit of
      // the window). resetTime is informational — callers only read `allowed` —
      // so we skip the extra TTL round-trip to halve Upstash usage.
      const current = await cacheIncr(`rl:${key}`, Math.ceil(windowMs / 1000));
      return {
        allowed: current <= maxRequests,
        remaining: Math.max(0, maxRequests - current),
        resetTime: Date.now() + windowMs,
      };
    } catch (e) {
      console.warn(
        '[RateLimit] Redis check failed, using in-memory fallback:',
        e instanceof Error ? e.message : String(e)
      );
    }
  }
  return checkRateLimitMemory(key, maxRequests, windowMs);
}

/**
 * Create a rate limiter with fixed configuration
 */
export function createRateLimiter(config: RateLimitConfig) {
  return (request: NextRequest) => rateLimit(request, config);
}

// Pre-configured rate limiters for common use cases
export const RateLimiters = {
  /** Public API endpoints - 100 req/min */
  public: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 100, keyPrefix: 'public' }),

  /** Authentication endpoints - 10 req/min */
  auth: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 10, keyPrefix: 'auth' }),

  /** Lead creation - 50 req/min */
  leads: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 50, keyPrefix: 'leads' }),

  /** Email sending - 20 req/min */
  email: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 20, keyPrefix: 'email' }),

  /** Webhook endpoints - 200 req/min */
  webhook: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 200, keyPrefix: 'webhook' }),

  /** Search endpoints - 30 req/min */
  search: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 30, keyPrefix: 'search' }),

  /** AI endpoints - 10 req/min (expensive operations) */
  ai: (request: NextRequest) =>
    rateLimit(request, { windowMs: 60000, max: 10, keyPrefix: 'ai' }),
};

/**
 * Rate limit middleware helper
 * Returns a Response if rate limited, null otherwise
 */
export async function checkRateLimit(
  request: NextRequest,
  limiter: (request: NextRequest) => Promise<RateLimitResult> = RateLimiters.public
): Promise<Response | null> {
  const result = await limiter(request);

  if (!result.success) {
    return new Response(
      JSON.stringify({
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: result.reset,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(result.reset),
          ...Object.fromEntries(result.headers.entries()),
        },
      }
    );
  }

  return null;
}

/**
 * Add rate limit headers to a response
 */
export function addRateLimitHeaders(
  response: Response,
  result: RateLimitResult
): Response {
  const newHeaders = new Headers(response.headers);
  result.headers.forEach((value, key) => {
    newHeaders.set(key, value);
  });
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  });
}