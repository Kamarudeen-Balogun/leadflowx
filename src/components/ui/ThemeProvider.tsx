"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function ThemeProvider() {
  useEffect(() => {
    let mounted = true;

    const applyTheme = async () => {
      if (!mounted) return;

      // Check if user is authenticated
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        // Not authenticated — use localStorage only
        const saved = localStorage.getItem("theme");
        const isDark = saved ? saved === "dark" : true;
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
        } else {
          // API error — use localStorage
          const saved = localStorage.getItem("theme");
          const isDark = saved ? saved === "dark" : true;
          document.documentElement.classList.toggle("light", !isDark);
        }
      } catch {
        const saved = localStorage.getItem("theme");
        const isDark = saved ? saved === "dark" : true;
        document.documentElement.classList.toggle("light", !isDark);
      }
    };

    applyTheme();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "leadflowx_settings_changed" || e.key === "theme") {
        applyTheme();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Poll every 10 seconds instead of 5 to reduce API calls
    const interval = setInterval(applyTheme, 10000);

    return () => {
      mounted = false;
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  return null;
}
