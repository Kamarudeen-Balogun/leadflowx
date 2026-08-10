"use client";

/**
 * Client-side Data Cache for LeadFlowX
 * Lightweight in-memory cache for client-side data persistence
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

// In-memory cache storage
const memoryCache = new Map<string, CacheEntry<any>>();

// Cache key constants
export const CLIENT_CACHE_KEYS = {
  LEADS: "leadflow_client_leads",
  SETTINGS: "leadflow_client_settings",
  TEAM: "leadflow_client_team",
  WORKFLOWS: "leadflow_client_workflows",
  AGENT_CONFIGS: "leadflow_client_agent_configs",
  NOTIFICATIONS: "leadflow_client_notifications",
} as const;

/**
 * Client-side data cache utility
 */
export const clientDataCache = {
  /**
   * Get data from cache or fetch if expired/missing
   */
  async get<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: { ttl?: number; forceRefresh?: boolean }
  ): Promise<T> {
    const ttl = options?.ttl ?? 30000; // Default 30 seconds
    const forceRefresh = options?.forceRefresh ?? false;
    
    // Check memory cache first
    const cached = memoryCache.get(key);
    const now = Date.now();
    
    if (!forceRefresh && cached && now - cached.timestamp < cached.ttl) {
      return cached.data as T;
    }
    
    // Fetch fresh data
    const data = await fetcher();
    
    // Store in memory cache
    memoryCache.set(key, {
      data,
      timestamp: now,
      ttl,
    });
    
    return data;
  },
  
  /**
   * Invalidate a cache key
   */
  invalidate(key: string): void {
    memoryCache.delete(key);
  },

  /**
   * Synchronously read whatever is cached for a key, ignoring TTL. Returns
   * undefined when nothing has ever been cached. Used for instant first paint
   * (stale-while-revalidate): render the last-known value immediately, then let
   * a background fetch refresh it. Never triggers a network request.
   */
  peek<T>(key: string): T | undefined {
    const cached = memoryCache.get(key);
    return cached ? (cached.data as T) : undefined;
  },
  
  /**
   * Clear all cache
   */
  clear(): void {
    memoryCache.clear();
  },
  
  /**
   * Check if a key is cached and valid
   */
  has(key: string): boolean {
    const cached = memoryCache.get(key);
    if (!cached) return false;
    return Date.now() - cached.timestamp < cached.ttl;
  },
};

export type { CacheEntry };