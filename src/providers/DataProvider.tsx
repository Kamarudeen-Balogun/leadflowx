"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { clientDataCache, CLIENT_CACHE_KEYS } from "@/lib/client-cache";
import { isPublicPage } from "@/lib/public-paths";

interface Lead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  title?: string;
  company?: string;
  location?: string;
  linkedin?: string;
  source: string;
  pipelineStage: string;
  intentScore: number;
  aiContextSummary?: string;
  aiSignals: any[];
  aiProcessing: boolean;
  lastActive?: string;
  createdAt: string;
}

interface Settings {
  highIntentTarget: number;
  enrichmentRateTarget: number;
  highIntentThreshold: number;
}

interface DataContextValue {
  leads: Lead[];
  settings: Settings;
  loading: boolean;
  leadsLoading: boolean;
  settingsLoading: boolean;
  refreshLeads: (force?: boolean) => Promise<void>;
  refreshSettings: (force?: boolean) => Promise<void>;
  invalidateLeads: () => void;
  invalidateSettings: () => void;
  // Real-time update methods
  addLead: (lead: Lead) => void;
  updateLead: (id: string, data: Partial<Lead>) => void;
  removeLead: (id: string) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const DEFAULT_SETTINGS: Settings = {
  highIntentTarget: 10,
  enrichmentRateTarget: 80,
  highIntentThreshold: 80,
};

// Polling interval for background updates (2 minutes)
const BACKGROUND_REFRESH_INTERVAL = 120000;

export function DataProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // On public / logged-out pages (landing, /auth, marketing, public capture)
  // this provider has no session and no reason to fetch app data. Left ungated,
  // its /api/leads fetch 401s and hard-redirects anonymous visitors to /auth/
  // login — the "landing page bounces me to login after a couple minutes" bug
  // (the 2-min background poll re-triggers it). Gate every effect on this.
  const isPublic = isPublicPage(pathname);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const initialLoadDone = useRef(false);
  const backgroundRefreshRef = useRef<NodeJS.Timeout | null>(null);

  const loading = leadsLoading || settingsLoading;

  // Fetch leads with cache
  const refreshLeads = useCallback(async (force = false) => {
    try {
      const data = await clientDataCache.get<Lead[]>(
        CLIENT_CACHE_KEYS.LEADS,
        async () => {
          const res = await fetch("/api/leads");
          // Handle authentication failures - don't cache empty results
          if (res.status === 401) {
            // Session is invalid, clear cache and throw
            clientDataCache.clear();
            throw new Error("UNAUTHORIZED");
          }
          if (!res.ok) throw new Error("Failed to fetch leads");
          return res.json();
        },
        { ttl: 30000, forceRefresh: force }
      );
      // Only update state if we got valid data
      if (data && Array.isArray(data)) {
        setLeads(data);
      }
    } catch (err: any) {
      console.error("Failed to fetch leads:", err);
      // On an invalid/expired session, actively send the user to login rather
      // than leaving them on a half-loaded protected page. (The server
      // middleware also gates navigations, but an in-app fetch that 401s needs
      // this client-side bounce to recover.)
      if (err?.message === "UNAUTHORIZED" && typeof window !== "undefined") {
        const path = window.location.pathname;
        // Never bounce to login from a public/logged-out page (landing, /auth,
        // marketing, public capture). Those legitimately have no session; a
        // redirect there is the landing-page auto-redirect bug. Only protected
        // app pages recover by sending the user to login.
        if (!isPublicPage(path)) {
          window.location.href = `/auth/login?next=${encodeURIComponent(path)}`;
          return;
        }
      }
    } finally {
      setLeadsLoading(false);
    }
  }, []);

  // Fetch settings with cache
  const refreshSettings = useCallback(async (force = false) => {
    try {
      const data = await clientDataCache.get<{
        highIntentTarget?: string;
        enrichmentRateTarget?: string;
        highIntentThreshold?: string;
      }>(
        CLIENT_CACHE_KEYS.SETTINGS,
        async () => {
          const res = await fetch("/api/settings");
          // Handle authentication failures
          if (res.status === 401) {
            clientDataCache.clear();
            throw new Error("UNAUTHORIZED");
          }
          if (!res.ok) return {};
          return res.json();
        },
        { ttl: 60000, forceRefresh: force }
      );
      // Only update settings if we got valid data
      if (data && typeof data === 'object') {
        setSettings({
          highIntentTarget: parseInt(data.highIntentTarget || "") || 10,
          enrichmentRateTarget: parseInt(data.enrichmentRateTarget || "") || 80,
          highIntentThreshold: parseInt(data.highIntentThreshold || "") || 80,
        });
      }
    } catch (err: any) {
      console.error("Failed to fetch settings:", err);
      // Don't clear settings on auth failure - keep existing data
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  // Invalidate cache methods
  const invalidateLeads = useCallback(() => {
    clientDataCache.invalidate(CLIENT_CACHE_KEYS.LEADS);
  }, []);

  const invalidateSettings = useCallback(() => {
    clientDataCache.invalidate(CLIENT_CACHE_KEYS.SETTINGS);
  }, []);

  // Real-time update methods (update local state immediately)
  const addLead = useCallback((lead: Lead) => {
    setLeads((prev) => [lead, ...prev]);
    invalidateLeads();
  }, [invalidateLeads]);

  const updateLead = useCallback((id: string, data: Partial<Lead>) => {
    setLeads((prev) => 
      prev.map((lead) => (lead.id === id ? { ...lead, ...data } : lead))
    );
    invalidateLeads();
  }, [invalidateLeads]);

  const removeLead = useCallback((id: string) => {
    setLeads((prev) => prev.filter((lead) => lead.id !== id));
    invalidateLeads();
  }, [invalidateLeads]);

  // Initial load - only once
  useEffect(() => {
    // Public/logged-out pages: no session, no app data to load. Skip fetching
    // (which would 401 and bounce to login) and settle the loading flags so any
    // accidental consumer sees "done, empty" rather than a perpetual spinner.
    if (isPublic) {
      setLeadsLoading(false);
      setSettingsLoading(false);
      return;
    }
    if (!initialLoadDone.current) {
      initialLoadDone.current = true;
      refreshLeads();
      refreshSettings();

      // Check onboarding status — redirect if not completed
      const skipPaths = ['/onboarding', '/login', '/signup', '/c/', '/book/', '/api/'];
      const shouldCheck = !skipPaths.some((p) => pathname.startsWith(p));
      if (shouldCheck) {
        fetch('/api/onboarding')
          .then((r) => r.ok ? r.json() : null)
          .then((data) => {
            if (data && data.completed === false) {
              router.replace('/onboarding');
            }
          })
          .catch(() => {});
      }
    }
  }, [refreshLeads, refreshSettings, pathname, router, isPublic]);

  // Background refresh - silent updates. Never poll on public pages.
  useEffect(() => {
    if (isPublic) return;
    backgroundRefreshRef.current = setInterval(() => {
      refreshLeads(true);
    }, BACKGROUND_REFRESH_INTERVAL);

    return () => {
      if (backgroundRefreshRef.current) {
        clearInterval(backgroundRefreshRef.current);
      }
    };
  }, [refreshLeads, isPublic]);

  // Listen for storage events (cross-tab sync)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "leadflow_leads_updated") {
        refreshLeads(true);
      } else if (e.key === "leadflow_settings_updated") {
        refreshSettings(true);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [refreshLeads, refreshSettings]);

  // Listen for custom events (same-tab updates)
  useEffect(() => {
    const handleLeadsUpdate = () => refreshLeads(true);
    const handleSettingsUpdate = () => refreshSettings(true);

    window.addEventListener("leadflow:leads-updated", handleLeadsUpdate);
    window.addEventListener("leadflow:settings-updated", handleSettingsUpdate);

    return () => {
      window.removeEventListener("leadflow:leads-updated", handleLeadsUpdate);
      window.removeEventListener("leadflow:settings-updated", handleSettingsUpdate);
    };
  }, [refreshLeads, refreshSettings]);

  return (
    <DataContext.Provider
      value={{
        leads,
        settings,
        loading,
        leadsLoading,
        settingsLoading,
        refreshLeads,
        refreshSettings,
        invalidateLeads,
        invalidateSettings,
        addLead,
        updateLead,
        removeLead,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error("useData must be used within a DataProvider");
  }
  return context;
}

// Hook for just leads (lighter re-renders)
export function useLeads() {
  const { leads, leadsLoading, refreshLeads, addLead, updateLead, removeLead } = useData();
  return { leads, loading: leadsLoading, refreshLeads, addLead, updateLead, removeLead };
}

// Hook for just settings
export function useSettings() {
  const { settings, settingsLoading, refreshSettings } = useData();
  return { settings, loading: settingsLoading, refreshSettings };
}