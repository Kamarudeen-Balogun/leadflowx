"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function ThemeProvider() {
  useEffect(() => {
    const applyTheme = async () => {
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
      fetch("/api/settings")
        .then((res) => (res.ok ? res.json() : {}))
        .then((data: Record<string, string>) => {
          const isDark = data.darkMode !== "false";
          document.documentElement.classList.toggle("light", !isDark);
        })
        .catch(() => {
          const saved = localStorage.getItem("theme");
          const isDark = saved ? saved === "dark" : true;
          document.documentElement.classList.toggle("light", !isDark);
        });
    };

    applyTheme();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "leadflowx_settings_changed" || e.key === "theme") {
        applyTheme();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    const interval = setInterval(applyTheme, 5000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  return null;
}
