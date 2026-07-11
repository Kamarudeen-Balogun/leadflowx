/**
 * Rate Limiting Utility for LeadFlowX
 * Uses Upstash Redis for distributed rate limiting
 */

import { NextRequest } from 'next/server';
import { cacheIncr, cacheTTL, isRedisConfigured } from './cache';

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
function getClientIp(request: NextRequest): string {
  // Vercel/Cloudflare headers
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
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

  // If Redis not configured, allow all requests
  if (!isRedisConfigured()) {
    console.warn('[RateLimit] Redis not configured, skipping rate limit');
    return {
      success: true,
      remaining: max,
      reset: Math.ceil(windowMs / 1000),
      current: 0,
      headers: createRateLimitHeaders(max, max, Math.ceil(windowMs / 1000)),
    };
  }

  const ip = getClientIp(request);
  const key = `${keyPrefix}:${ip}`;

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