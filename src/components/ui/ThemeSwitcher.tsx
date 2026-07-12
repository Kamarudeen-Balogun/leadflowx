"use client";

import { useState, useEffect } from 'react';
import { toggleTheme, getThemePreference } from './ThemeProvider';

export function ThemeSwitcher() {
  // Default to light mode (false) to match blocking script default
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsDark(getThemePreference());

    // Listen for theme changes from other tabs
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "theme" && e.newValue) {
        setIsDark(e.newValue === "dark");
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleToggle = () => {
    const newIsDark = !isDark;
    setIsDark(newIsDark);
    toggleTheme(newIsDark);
  };

  // Use theme-aware classes for consistent styling
  // Show a placeholder that matches the default light theme during SSR
  if (!mounted) {
    return (
      <button className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center">
        <span className="material-symbols-outlined text-text-secondary">dark_mode</span>
      </button>
    );
  }

  return (
    <button
      onClick={handleToggle}
      className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center transition-colors"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="material-symbols-outlined text-text-secondary">
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
}
