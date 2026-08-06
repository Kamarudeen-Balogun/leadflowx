"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clientDataCache } from "@/lib/client-cache";

interface Options<T> {
  /** Cache lifetime in ms before a foreground fetch is considered stale. Default 30s. */
  ttl?: number;
  /** Skip fetching entirely (e.g. waiting on a dependency). */
  enabled?: boolean;
  /** Transform/validate the raw JSON before it's cached and returned. */
  select?: (raw: any) => T;
}

interface Result<T> {
  data: T | undefined;
  /** True only on the very first load with no cached value to show. */
  loading: boolean;
  /** True while a background revalidation is in flight (cached value already shown). */
  validating: boolean;
  error: Error | null;
  /** Force a fresh fetch, bypassing TTL. */
  refresh: () => Promise<void>;
  /** Replace the cached value locally (optimistic updates). */
  mutate: (next: T) => void;
}

/**
 * Stale-while-revalidate fetch hook backed by the shared in-memory
 * `clientDataCache`. On mount it paints the last-known value instantly (no
 * spinner on repeat visits), then revalidates in the background when the cached
 * entry is older than `ttl`. This is what kills the "every page reloads on every
 * visit" churn — pages that used a raw `useEffect(fetch)` showed a spinner on
 * each navigation because nothing persisted across route changes.
 */
export function useCachedFetch<T = any>(
  key: string | null,
  url: string,
  options: Options<T> = {}
): Result<T> {
  const { ttl = 30000, enabled = true, select } = options;
  const selectRef = useRef(select);
  // Keep the latest transform without making `run` depend on it (an inline
  // `select` would otherwise change identity every render). Written in an
  // effect, not during render, so React's ref rules stay satisfied.
  useEffect(() => {
    selectRef.current = select;
  });

  // Seed synchronously from cache so the first render already has data.
  const [data, setData] = useState<T | undefined>(() =>
    key ? clientDataCache.peek<T>(key) : undefined
  );
  const [loading, setLoading] = useState<boolean>(() =>
    key ? clientDataCache.peek<T>(key) === undefined : false
  );
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const run = useCallback(
    async (force: boolean) => {
      if (!key || !enabled) return;
      const hadCache = clientDataCache.peek<T>(key) !== undefined;
      if (hadCache) setValidating(true);
      else setLoading(true);
      try {
        const result = await clientDataCache.get<T>(
          key,
          async () => {
            const res = await fetch(url);
            if (res.status === 401) {
              clientDataCache.invalidate(key);
              throw new Error("UNAUTHORIZED");
            }
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            const raw = await res.json();
            return selectRef.current ? selectRef.current(raw) : (raw as T);
          },
          { ttl, forceRefresh: force }
        );
        setData(result);
        setError(null);
      } catch (err: any) {
        setError(err instanceof Error ? err : new Error(String(err)));
        // On an expired session, bounce to login rather than stranding the user.
        if (err?.message === "UNAUTHORIZED" && typeof window !== "undefined") {
          const path = window.location.pathname;
          if (!path.startsWith("/auth")) {
            window.location.href = `/auth/login?next=${encodeURIComponent(path)}`;
          }
        }
      } finally {
        setLoading(false);
        setValidating(false);
      }
    },
    [key, url, ttl, enabled]
  );

  useEffect(() => {
    if (!key || !enabled) return;
    // Paint cached value immediately; only hit the network if it's stale.
    if (clientDataCache.has(key)) {
      setData(clientDataCache.peek<T>(key));
      setLoading(false);
    } else {
      void run(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  const refresh = useCallback(() => run(true), [run]);

  const mutate = useCallback(
    (next: T) => {
      setData(next);
      if (key) {
        // Write straight into the shared cache so other consumers see it too.
        clientDataCache.invalidate(key);
        void clientDataCache.get<T>(key, async () => next, { ttl });
      }
    },
    [key, ttl]
  );

  return { data, loading, validating, error, refresh, mutate };
}
