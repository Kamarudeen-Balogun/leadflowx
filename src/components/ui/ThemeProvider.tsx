"use client";

import { useEffect } from "react";

/**
 * ThemeProvider handles theme switching across the app.
 * 
 * To prevent flash of wrong theme on initial load, a blocking script
 * is injected in layout.tsx that runs before React hydrates.
 * This component then syncs with that initial state and handles updates.
 * 
 * Default theme is LIGHT mode.
 */
export function ThemeProvider() {
  useEffect(() => {
    // Initial theme is already set by blocking script in layout.tsx
    // This component only listens for cross-tab sync
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "theme" && e.newValue) {
        const isDark = e.newValue === "dark";
        document.documentElement.classList.toggle("light", !isDark);
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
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
 * Returns true for dark mode, false for light mode.
 * Defaults to light mode (false).
 */
export function getThemePreference(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("theme");
  // Default to light mode if no saved preference
  return saved ? saved === "dark" : false;
}
