"use client";

import { useEffect, useState, useRef } from "react";
import { ToastMessage } from "@/hooks/useToast";

interface ToastContainerProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

interface ToastItemProps {
  toast: ToastMessage;
  onRemove: (id: string) => void;
}

const colors = {
  success: "border-success/40 bg-success/15",
  info: "border-primary/40 bg-primary/15",
  error: "border-error/40 bg-error/15",
  ai: "border-ai-purple/40 bg-ai-purple/15",
  warning: "border-warning/40 bg-warning/15",
};

const iconColors = {
  success: "text-success",
  info: "text-primary-light",
  error: "text-error",
  ai: "text-ai-purple-light",
  warning: "text-warning",
};

const iconBgColors = {
  success: "bg-success/20",
  info: "bg-primary/20",
  error: "bg-error/20",
  ai: "bg-ai-purple/20",
  warning: "bg-warning/20",
};

function ToastItem({ toast, onRemove }: ToastItemProps) {
  const [isExiting, setIsExiting] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const exitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isExitingRef = useRef(false);

  const handleRemove = () => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    setIsExiting(true);
    exitTimerRef.current = setTimeout(() => {
      onRemove(toast.id);
    }, 300);
  };

  useEffect(() => {
    // Trigger mount animation
    requestAnimationFrame(() => {
      setIsMounted(true);
    });

    // Auto-close timer
    timerRef.current = setTimeout(() => {
      handleRemove();
    }, 4000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, []);

  return (
    <div
      className={`flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-3.5 border rounded-xl shadow-2xl shadow-black/30 ${colors[toast.variant]} backdrop-blur-xl min-w-[280px] sm:min-w-[320px] max-w-[90vw] sm:max-w-[450px] transition-all duration-300 ease-out ${
        isMounted && !isExiting
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 -translate-y-4'
      }`}
      style={{
        willChange: 'transform, opacity',
        backgroundColor: 'rgba(23, 31, 51, 0.95)',
      }}
    >
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBgColors[toast.variant]}`}>
        <span className={`material-symbols-outlined text-xl ${iconColors[toast.variant]}`}>
          {toast.icon}
        </span>
      </div>
      <p className="text-sm font-medium text-text-primary flex-1 leading-snug">{toast.message}</p>
      <button
        onClick={handleRemove}
        className="text-text-secondary hover:text-text-primary flex-shrink-0 cursor-pointer p-1.5 rounded-lg hover:bg-surface-container-high/50 transition-colors"
      >
        <span className="material-symbols-outlined text-base">close</span>
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 sm:top-6 left-1/2 z-[9999] flex flex-col gap-2 items-center" style={{ transform: 'translateX(-50%)' }}>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  );
}
