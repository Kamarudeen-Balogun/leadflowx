import { prisma } from "./prisma";

interface CacheEntry {
  data: Record<string, string>;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const TTL_MS = 60_000; // 60 seconds

export async function getCachedSettings(organizationId: string | null): Promise<Record<string, string>> {
  const key = organizationId || "__global__";
  const now = Date.now();
  const entry = cache.get(key);

  if (entry && entry.expiresAt > now) {
    return entry.data;
  }

  const settings = await prisma.appSettings.findMany({
    where: organizationId ? { organizationId } : {},
  });

  const map: Record<string, string> = {};
  for (const s of settings) {
    map[s.key] = s.value;
  }

  cache.set(key, { data: map, expiresAt: now + TTL_MS });
  return map;
}

export function invalidateSettingsCache(organizationId?: string) {
  if (organizationId) {
    cache.delete(organizationId);
  } else {
    cache.clear();
  }
}
