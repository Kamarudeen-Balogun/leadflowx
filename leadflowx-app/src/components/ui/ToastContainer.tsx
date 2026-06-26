"use client";

import { ToastMessage } from "@/hooks/useToast";

interface ToastContainerProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

const colors = {
  success: "border-tertiary/40 bg-tertiary/10",
  info: "border-primary/40 bg-primary/10",
  error: "border-red-500/40 bg-red-500/10",
  ai: "border-secondary/40 bg-secondary/10",
  warning: "border-amber-500/40 bg-amber-500/10",
};

const iconColors = {
  success: "text-tertiary",
  info: "text-primary-light",
  error: "text-red-400",
  ai: "text-secondary-light",
  warning: "text-amber-400",
};

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-8 z-[100] flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`glass-overlay flex items-center gap-3 px-4 py-3 border ${colors[toast.variant]} shadow-xl shadow-black/30 animate-slide-up min-w-[280px] max-w-[400px]`}
        >
          <span className={`material-symbols-outlined text-lg ${iconColors[toast.variant]}`}>
            {toast.icon}
          </span>
          <p className="text-sm font-medium flex-1">{toast.message}</p>
          <button
            onClick={() => onRemove(toast.id)}
            className="text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      ))}
    </div>
  );
}
