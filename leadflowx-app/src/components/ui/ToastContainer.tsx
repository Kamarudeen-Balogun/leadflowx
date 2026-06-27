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
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center gap-3 px-5 py-3.5 border rounded-lg shadow-2xl ${colors[toast.variant]} bg-surface-container/95 backdrop-blur-md min-w-[320px] max-w-[450px] animate-slide-up`}
        >
          <span className={`material-symbols-outlined text-xl ${iconColors[toast.variant]}`}>
            {toast.icon}
          </span>
          <p className="text-sm font-medium text-text-primary flex-1">{toast.message}</p>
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
