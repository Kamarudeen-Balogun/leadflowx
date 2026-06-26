"use client";

import { useEffect } from "react";

export function ThemeProvider() {
  useEffect(() => {
    // Check settings for dark mode preference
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
  }, []);

  return null;
}
