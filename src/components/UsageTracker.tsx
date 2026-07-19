"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView, initClickTracking } from "@/lib/usage-tracker";

// Mounted once inside the authenticated app shell. Emits a page_view on every
// route change and installs the delegated `data-track` click listener. Renders
// nothing.
export function UsageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const cleanup = initClickTracking();
    return cleanup;
  }, []);

  useEffect(() => {
    if (pathname) trackPageView(pathname);
  }, [pathname]);

  return null;
}
