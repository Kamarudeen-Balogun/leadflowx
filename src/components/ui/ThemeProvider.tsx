"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * ThemeProvider handles theme switching across the app.
 * 
 * To prevent flash of wrong theme on initial load, a blocking script
 * is injected in layout.tsx that runs before React hydrates.
 * This component then syncs with that initial state and handles updates.
 */
export function ThemeProvider() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const applyTheme = async () => {
      if (!isMounted) return;

      // Check if user is authenticated
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        // Not authenticated — use localStorage only
        const saved = localStorage.getItem("theme");
        const isDark = saved ? saved === "dark" : false;
        document.documentElement.classList.toggle("light", !isDark);
        return;
      }

      // Authenticated — fetch from settings API
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data: Record<string, string> = await res.json();
          const isDark = data.darkMode !== "false";
          document.documentElement.classList.toggle("light", !isDark);
          // Sync localStorage with server preference
          localStorage.setItem("theme", isDark ? "dark" : "light");
        } else {
          // API error — use localStorage
          const saved = localStorage.getItem("theme");
          const isDark = saved ? saved === "dark" : false;
          document.documentElement.classList.toggle("light", !isDark);
        }
      } catch {
        const saved = localStorage.getItem("theme");
        const isDark = saved ? saved === "dark" : false;
        document.documentElement.classList.toggle("light", !isDark);
      }
    };

    // Mark as mounted after initial hydration
    setMounted(true);
    
    // Apply theme after mount (initial theme already set by blocking script)
    applyTheme();

    // Listen for storage changes (cross-tab sync)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "leadflowx_settings_changed" || e.key === "theme") {
        applyTheme();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Poll every 10 seconds to sync with server settings
    const interval = setInterval(applyTheme, 10000);

    return () => {
      isMounted = false;
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  return null;
}

/**
 * Helper function to toggle theme from any component.
 * Updates both localStorage and DOM immediately for instant feedback.
 */
export function toggleTheme(isDark: boolean) {
  localStorage.setItem("theme", isDark ? "dark" : "light");
  document.documentElement.classList.toggle("light", !isDark);
}

/**
 * Helper to get current theme preference from localStorage.
 * Returns true for dark mode, false for light mode (default).
 */
export function getThemePreference(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("theme");
  return saved ? saved === "dark" : false;
}
