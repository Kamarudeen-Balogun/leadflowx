// Simple in-memory rate limiter
// For production, replace with Upstash Redis: https://upstash.com

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Cleanup old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt < now) store.delete(key);
  }
}, 5 * 60 * 1000);

export function rateLimit(
  key: string,
  maxRequests: number = 100,
  windowMs: number = 60 * 1000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetAt: now + windowMs };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count, resetAt: entry.resetAt };
}

// Stricter limits for auth endpoints
export const AUTH_RATE_LIMIT = { max: 5, window: 15 * 60 * 1000 }; // 5 per 15 min
export const API_RATE_LIMIT = { max: 100, window: 60 * 1000 }; // 100 per min
export const WEBHOOK_RATE_LIMIT = { max: 30, window: 60 * 1000 }; // 30 per min
