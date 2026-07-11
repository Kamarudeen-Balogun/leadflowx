/**
 * Redis Caching Utility for LeadFlowX
 * Uses Upstash Redis for distributed caching
 */

import { Redis } from '@upstash/redis';

// Lazy-loaded Redis client
let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    
    if (!url || !token) {
      throw new Error('Missing Upstash Redis credentials. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN');
    }
    
    redis = new Redis({ url, token });
  }
  return redis;
}

/**
 * Check if Redis is configured
 */
export function isRedisConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

/**
 * Get a value from cache or fetch it if not found
 */
export async function cacheGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = 3600
): Promise<T> {
  // Skip cache in development if Redis not configured
  if (!isRedisConfigured()) {
    return fetcher();
  }

  try {
    const client = getRedis();
    const cached = await client.get<T>(key);
    
    if (cached !== null) {
      return cached;
    }

    const data = await fetcher();
    await client.setex(key, ttl, JSON.stringify(data));
    return data;
  } catch (error) {
    console.error('[Cache] Error getting from cache:', error);
    // Fallback to fetcher on cache error
    return fetcher();
  }
}

/**
 * Set a value in cache
 */
export async function cacheSet<T>(
  key: string,
  data: T,
  ttl: number = 3600
): Promise<void> {
  if (!isRedisConfigured()) {
    return;
  }

  try {
    const client = getRedis();
    await client.setex(key, ttl, JSON.stringify(data));
  } catch (error) {
    console.error('[Cache] Error setting cache:', error);
  }
}

/**
 * Get a value directly from cache
 */
export async function cacheGetDirect<T>(key: string): Promise<T | null> {
  if (!isRedisConfigured()) {
    return null;
  }

  try {
    const client = getRedis();
    return await client.get<T>(key);
  } catch (error) {
    console.error('[Cache] Error getting from cache:', error);
    return null;
  }
}

/**
 * Delete a key from cache
 */
export async function cacheDel(key: string): Promise<void> {
  if (!isRedisConfigured()) {
    return;
  }

  try {
    const client = getRedis();
    await client.del(key);
  } catch (error) {
    console.error('[Cache] Error deleting from cache:', error);
  }
}

/**
 * Invalidate cache by pattern
 * Note: This uses KEYS command which can be slow on large datasets
 * Use sparingly or consider using a different approach for production
 */
export async function cacheInvalidatePattern(pattern: string): Promise<number> {
  if (!isRedisConfigured()) {
    return 0;
  }

  try {
    const client = getRedis();
    const keys = await client.keys(pattern);
    
    if (keys.length === 0) {
      return 0;
    }
    
    await client.del(...keys);
    return keys.length;
  } catch (error) {
    console.error('[Cache] Error invalidating cache:', error);
    return 0;
  }
}

/**
 * Increment a counter in cache
 */
export async function cacheIncr(key: string, ttl?: number): Promise<number> {
  if (!isRedisConfigured()) {
    return 0;
  }

  try {
    const client = getRedis();
    const result = await client.incr(key);
    
    if (ttl && result === 1) {
      await client.expire(key, ttl);
    }
    
    return result;
  } catch (error) {
    console.error('[Cache] Error incrementing:', error);
    return 0;
  }
}

/**
 * Get TTL remaining for a key
 */
export async function cacheTTL(key: string): Promise<number> {
  if (!isRedisConfigured()) {
    return -1;
  }

  try {
    const client = getRedis();
    return await client.ttl(key);
  } catch (error) {
    console.error('[Cache] Error getting TTL:', error);
    return -1;
  }
}

// Cache key generators for common use cases
export const CacheKeys = {
  userCredits: (userId: string) => `user:${userId}:credits`,
  userPlan: (userId: string) => `user:${userId}:plan`,
  orgPlan: (orgId: string) => `org:${orgId}:plan`,
  orgTemplates: (orgId: string) => `org:${orgId}:templates`,
  orgWorkflows: (orgId: string) => `org:${orgId}:workflows`,
  orgLeadsCount: (orgId: string) => `org:${orgId}:leads:count`,
  leadDetails: (leadId: string) => `lead:${leadId}:details`,
  emailAccount: (accountId: string) => `email:${accountId}`,
  workflowExecutions: (workflowId: string) => `workflow:${workflowId}:executions`,
  rateLimit: (ip: string, endpoint: string) => `ratelimit:${endpoint}:${ip}`,
};

// Default TTL values (in seconds)
export const CacheTTL = {
  SHORT: 30,        // For frequently changing data
  MEDIUM: 120,      // For semi-static data
  STANDARD: 300,    // For standard cached data (5 min)
  LONG: 3600,       // For static data (1 hour)
  VERY_LONG: 86400, // For very static data (1 day)
};