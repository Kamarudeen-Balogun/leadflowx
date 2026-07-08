import { Redis } from '@upstash/redis';

// Upstash Redis client (lazy init — only connects when env vars are set)
let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
  return redis;
}

// In-memory fallback for local dev
interface MemoryEntry { count: number; resetAt: number; }
const memoryStore = new Map<string, MemoryEntry>();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.resetAt < now) memoryStore.delete(key);
  }
}, 5 * 60 * 1000);

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

export async function rateLimit(
  key: string,
  maxRequests: number = 100,
  windowMs: number = 60 * 1000
): Promise<RateLimitResult> {
  const client = getRedis();
  const now = Date.now();
  const resetAt = now + windowMs;

  if (client) {
    // Distributed rate limiting via Upstash Redis
    const redisKey = `rl:${key}`;
    const pipeline = client.pipeline();
    pipeline.incr(redisKey);
    pipeline.pexpire(redisKey, windowMs);
    const results = await pipeline.exec();
    const count = (results?.[0] as number) || 1;

    // Set expiry on first request
    if (count === 1) {
      await client.pexpire(redisKey, windowMs);
    }

    return {
      allowed: count <= maxRequests,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
      limit: maxRequests,
    };
  }

  // In-memory fallback
  const entry = memoryStore.get(key);
  if (!entry || entry.resetAt < now) {
    memoryStore.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: maxRequests - 1, resetAt, limit: maxRequests };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt, limit: maxRequests };
  }

  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count, resetAt, limit: maxRequests };
}

// Rate limit presets
export const AUTH_RATE_LIMIT = { max: 5, window: 15 * 60 * 1000 };
export const API_RATE_LIMIT = { max: 100, window: 60 * 1000 };
export const WEBHOOK_RATE_LIMIT = { max: 30, window: 60 * 1000 };
