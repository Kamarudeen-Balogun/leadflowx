"use client";

import { useEffect, useState, useRef, useCallback } from "react";

interface ToastProps {
  message: string;
  icon?: string;
  variant?: "success" | "info" | "ai" | "error" | "warning";
  onClose: () => void;
}

export function Toast({ message, icon = "check_circle", variant = "success", onClose }: ToastProps) {
  const [isExiting, setIsExiting] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const exitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isExitingRef = useRef(false);

  const handleClose = useCallback(() => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);
    exitTimerRef.current = setTimeout(() => {
      onClose();
    }, 300);
  }, [onClose]);

  useEffect(() => {
    // Trigger mount animation after initial render
    requestAnimationFrame(() => {
      setIsMounted(true);
    });

    // Auto-close timer
    timerRef.current = setTimeout(() => {
      handleClose();
    }, 4000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [handleClose]);

  const colors = {
    success: "border-success/40 bg-success/15",
    info: "border-primary/40 bg-primary/15",
    ai: "border-secondary/40 bg-secondary/15",
    error: "border-error/40 bg-error/15",
    warning: "border-warning/40 bg-warning/15",
  };
  
  const iconColors = {
    success: "text-success",
    info: "text-primary-light",
    ai: "text-secondary-light",
    error: "text-error",
    warning: "text-warning",
  };
  
  const iconBgColors = {
    success: "bg-success/20",
    info: "bg-primary/20",
    ai: "bg-secondary/20",
    error: "bg-error/20",
    warning: "bg-warning/20",
  };

  return (
    <div 
      className={`fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-[9999] transition-all duration-300 ease-out ${
        isMounted && !isExiting 
          ? 'opacity-100 translate-y-0' 
          : 'opacity-0 -translate-y-4'
      }`}
      style={{ 
        willChange: 'transform, opacity',
        transform: 'translateX(-50%)'
      }}
    >
      <div 
        className={`flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-3.5 border rounded-xl shadow-2xl shadow-black/30 ${colors[variant]} backdrop-blur-xl min-w-[280px] sm:min-w-[320px] max-w-[90vw] sm:max-w-[450px]`}
        style={{ 
          backgroundColor: 'rgba(23, 31, 51, 0.95)',
        }}
      >
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBgColors[variant]}`}>
          <span className={`material-symbols-outlined text-xl ${iconColors[variant]}`}>{icon}</span>
        </div>
        <p className="text-sm font-medium text-text-primary flex-1 leading-snug">{message}</p>
        <button 
          onClick={handleClose} 
          className="text-text-secondary hover:text-text-primary flex-shrink-0 cursor-pointer p-1.5 rounded-lg hover:bg-surface-container-high/50 transition-colors"
        >
          <span className="material-symbols-outlined text-base">close</span>
        </button>
      </div>
    </div>
  );
}
