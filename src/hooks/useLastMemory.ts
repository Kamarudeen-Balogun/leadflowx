"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Remembers scroll position and form data across page refreshes.
 * - Saves scroll position before unload
 * - Restores scroll position on load
 * - Saves form field values to localStorage
 * - Restores form field values on load
 */
export function useLastMemory(formRef?: React.RefObject<HTMLFormElement | null>) {
  const pathname = usePathname();
  const scrollRef = useRef<number>(0);

  // Scroll position memory
  useEffect(() => {
    const SCROLL_KEY = `leadflowx_scroll_${pathname}`;

    // Restore scroll position
    const saved = localStorage.getItem(SCROLL_KEY);
    if (saved) {
      const pos = parseInt(saved, 10);
      if (!isNaN(pos)) {
        // Small delay to let content render
        setTimeout(() => window.scrollTo(0, pos), 100);
      }
    }

    // Save scroll position before unload
    const handleBeforeUnload = () => {
      localStorage.setItem(SCROLL_KEY, String(window.scrollY));
    };

    // Save scroll position on scroll (throttled)
    let timeout: NodeJS.Timeout;
    const handleScroll = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        localStorage.setItem(SCROLL_KEY, String(window.scrollY));
      }, 200);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("scroll", handleScroll);
      clearTimeout(timeout);
    };
  }, [pathname]);

  // Form data memory
  useEffect(() => {
    if (!formRef?.current) return;

    const FORM_KEY = `leadflowx_form_${pathname}`;
    const form = formRef.current;

    // Restore form values
    try {
      const saved = localStorage.getItem(FORM_KEY);
      if (saved) {
        const values = JSON.parse(saved);
        const inputs = form.querySelectorAll("input, textarea, select");
        inputs.forEach((input) => {
          const el = input as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
          const name = el.name || el.id;
          if (name && values[name] !== undefined) {
            el.value = values[name];
          }
        });
      }
    } catch {}

    // Save form values on change
    const handleChange = () => {
      const values: Record<string, string> = {};
      const inputs = form.querySelectorAll("input, textarea, select");
      inputs.forEach((input) => {
        const el = input as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
        const name = el.name || el.id;
        if (name) {
          values[name] = el.value;
        }
      });
      try {
        localStorage.setItem(FORM_KEY, JSON.stringify(values));
      } catch {}
    };

    form.addEventListener("input", handleChange);
    form.addEventListener("change", handleChange);

    // Clear form data on successful submit
    const handleSubmit = () => {
      localStorage.removeItem(FORM_KEY);
    };
    form.addEventListener("submit", handleSubmit);

    return () => {
      form.removeEventListener("input", handleChange);
      form.removeEventListener("change", handleChange);
      form.removeEventListener("submit", handleSubmit);
    };
  }, [pathname, formRef]);
}
