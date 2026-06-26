"use client";

import { useEffect } from "react";

export function ThemeProvider() {
  useEffect(() => {
    const applyTheme = () => {
      fetch("/api/settings")
        .then((res) => (res.ok ? res.json() : {}))
        .then((data: Record<string, string>) => {
          const isDark = data.darkMode !== "false"; // Default to dark
          if (isDark) {
            document.documentElement.classList.remove("light");
          } else {
            document.documentElement.classList.add("light");
          }
        })
        .catch(() => {
          // Default to dark mode
          document.documentElement.classList.remove("light");
        });
    };

    // Apply theme on mount
    applyTheme();

    // Listen for storage changes (when settings are saved)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "leadflowx_settings_changed") {
        applyTheme();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Also poll every 5 seconds to catch settings changes
    const interval = setInterval(applyTheme, 5000);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  return null;
}
