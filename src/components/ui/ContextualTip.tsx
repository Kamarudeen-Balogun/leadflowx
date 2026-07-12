"use client";

import { useState, useEffect, useRef } from "react";

interface ContextualTipProps {
  id: string;
  message: string;
  icon?: string;
  docsLink?: string;
  docsLabel?: string;
  position?: "top" | "bottom" | "left" | "right";
  delay?: number;
  children?: React.ReactNode;
}

export function ContextualTip({
  id,
  message,
  icon = "lightbulb",
  docsLink,
  docsLabel = "Learn more",
  position = "bottom",
  delay = 2000,
  children,
}: ContextualTipProps) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const seen = localStorage.getItem(`tip-${id}`);
    if (!seen) {
      setDismissed(false);
      timerRef.current = setTimeout(() => setVisible(true), delay);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [id, delay]);

  const handleDismiss = () => {
    setVisible(false);
    setDismissed(true);
    localStorage.setItem(`tip-${id}`, "true");
  };

  if (dismissed || !visible) return null;

  const positionClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  const arrowClasses = {
    top: "top-full left-1/2 -translate-x-1/2 -mt-px border-t-border-subtle border-l-transparent border-r-transparent border-b-transparent",
    bottom: "bottom-full left-1/2 -translate-x-1/2 -mb-px border-b-border-subtle border-l-transparent border-r-transparent border-t-transparent",
    left: "left-full top-1/2 -translate-y-1/2 -ml-px border-l-border-subtle border-t-transparent border-b-transparent border-r-transparent",
    right: "right-full top-1/2 -translate-y-1/2 -mr-px border-r-border-subtle border-t-transparent border-b-transparent border-l-transparent",
  };

  return (
    <div className={`fixed z-50 animate-fade-in ${typeof window !== 'undefined' && window.innerWidth < 640 ? 'inset-x-4 top-auto bottom-20' : 'absolute ' + positionClasses[position]}`}>
      {/* Arrow - hidden on mobile */}
      <div className={`hidden sm:block absolute w-0 h-0 border-[6px] ${arrowClasses[position]}`} />

      {/* Tooltip content */}
      <div className="relative w-full sm:w-64 bg-surface-container-high border border-border-subtle rounded-xl shadow-xl p-3">
        <div className="flex items-start gap-2">
          <span className="material-symbols-outlined text-primary text-base mt-0.5 shrink-0 animate-pulse">{icon}</span>
          <p className="text-xs text-text-primary leading-relaxed flex-1">{message}</p>
          <button
            onClick={handleDismiss}
            className="text-text-secondary hover:text-text-primary shrink-0 -mt-0.5 -mr-0.5"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>

        <div className="flex items-center justify-between mt-2 pt-2 border-t border-border-subtle/50">
          {docsLink && (
            <a
              href={docsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-primary-light hover:text-primary font-semibold flex items-center gap-0.5"
            >
              {docsLabel}
              <span className="material-symbols-outlined text-xs">open_in_new</span>
            </a>
          )}
          <button
            onClick={handleDismiss}
            className="text-[10px] font-semibold text-text-secondary hover:text-text-primary ml-auto"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
