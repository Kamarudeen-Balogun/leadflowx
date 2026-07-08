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
  const colorMap = { danger: "text-red-400", warning: "text-amber-400", info: "text-primary-light" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative glass-card w-full max-w-md p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
        <div className="flex items-start gap-4">
          <div className={`w-10 h-10 rounded-lg bg-surface-container-highest flex items-center justify-center shrink-0 ${colorMap[variant]}`}>
            <span className="material-symbols-outlined">{iconMap[variant]}</span>
          </div>
          <div className="flex-1">
            <h3 className="text-base font-semibold mb-1">{title}</h3>
            <p className="text-sm text-text-secondary">{message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button variant={confirmVariant} size="sm" onClick={onConfirm} disabled={loading}>
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
