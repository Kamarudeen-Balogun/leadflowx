/**
 * Redis Cache Utility for LeadFlowX
 * Uses Upstash Redis for distributed caching and rate limiting
 */

import { Redis } from '@upstash/redis';

// Lazy-loaded Redis client
let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (redis) return redis;
  
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  
  if (!url || !token) {
    console.warn('[Cache] Redis not configured - rate limiting disabled');
    return null;
  }
  
  redis = new Redis({ url, token });
  return redis;
}

/**
 * Check if Redis is configured
 */
export function isRedisConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

/**
 * Increment a counter with TTL (for rate limiting)
 */
export async function cacheIncr(key: string, ttlSeconds: number): Promise<number> {
  const client = getRedis();
  if (!client) return 0;
  
  const result = await client.incr(key);
  if (result === 1) {
    await client.expire(key, ttlSeconds);
  }
  return result;
}

/**
 * Get TTL for a key
 */
export async function cacheTTL(key: string): Promise<number> {
  const client = getRedis();
  if (!client) return 0;
  
  return client.ttl(key);
}

/**
 * Get a value from cache
 */
export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (!client) return null;
  
  const data = await client.get(key);
  return data as T | null;
}

/**
 * Set a value in cache with TTL
 */
export async function cacheSet(key: string, value: any, ttlSeconds: number): Promise<void> {
  const client = getRedis();
  if (!client) return;
  
  await client.setex(key, ttlSeconds, JSON.stringify(value));
}

/**
 * Delete a key from cache
 */
export async function cacheDel(key: string): Promise<void> {
  const client = getRedis();
  if (!client) return;
  
  await client.del(key);
}

// Export redis client for advanced usage
export { getRedis };