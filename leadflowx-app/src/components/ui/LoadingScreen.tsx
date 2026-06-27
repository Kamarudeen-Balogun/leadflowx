"use client";

import { useEffect, useState } from "react";

export function LoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 800);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-bg-deep flex flex-col items-center justify-center transition-opacity duration-500" style={{ opacity: visible ? 1 : 0 }}>
      {/* Animated rings */}
      <div className="relative w-20 h-20">
        <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary animate-spin" style={{ animationDuration: "1s" }} />
        <div className="absolute inset-2 rounded-full border-2 border-transparent border-t-secondary animate-spin" style={{ animationDuration: "1.5s", animationDirection: "reverse" }} />
        <div className="absolute inset-4 rounded-full border-2 border-transparent border-t-tertiary animate-spin" style={{ animationDuration: "2s" }} />
        {/* Center dot */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        </div>
      </div>

      {/* Brand */}
      <div className="mt-6 flex items-center gap-2">
        <img src="/logo.svg" alt="LeadFlowX" className="w-6 h-6" />
        <span className="text-sm font-semibold text-text-primary tracking-wide">LeadFlowX</span>
      </div>

      {/* Subtle tagline */}
      <p className="mt-2 text-xs text-text-secondary/60">AI-Powered B2B CRM</p>
    </div>
  );
}
