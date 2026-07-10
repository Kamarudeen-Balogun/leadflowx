"use client";

import { Button } from "./Button";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const confirmVariant = variant === "danger" ? "primary" : variant === "warning" ? "ai" : "primary";
  const iconMap = { danger: "warning", warning: "error", info: "info" };
   const colorMap = { danger: "text-error", warning: "text-warning", info: "text-primary-light" };

  const bgColorMap = { 
    danger: "bg-error/10 border-error/20", 
    warning: "bg-warning/10 border-warning/20", 
    info: "bg-primary/10 border-primary/20" 
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-surface-container border border-border-subtle rounded-2xl w-full max-w-md shadow-2xl animate-scale-in overflow-hidden">
        {/* Header with icon */}
        <div className={`flex items-center gap-4 p-6 ${bgColorMap[variant]}`}>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${colorMap[variant]}`}>
            <span className="material-symbols-outlined text-2xl">{iconMap[variant]}</span>
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-text-primary">{title}</h3>
            <p className="text-sm text-text-secondary mt-1">{message}</p>
          </div>
        </div>
        
        {/* Actions */}
        <div className="flex justify-end gap-3 px-6 py-4 bg-surface-container-low border-t border-border-subtle">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button 
            variant={variant === "danger" ? "primary" : "ai"} 
            size="sm" 
            onClick={onConfirm} 
            disabled={loading}
            className={variant === "danger" ? "bg-error hover:bg-error/90" : ""}
          >
            {loading ? (
              <>
                <span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>
                Processing...
              </>
            ) : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
