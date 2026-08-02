"use client";

import { BaseModal } from "./BaseModal";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" uses a red confirm button + warning icon; "default" uses primary. */
  variant?: "default" | "danger";
  /** Shows a spinner + disables buttons while the confirm action runs. */
  loading?: boolean;
  icon?: string;
}

/**
 * Website-styled replacement for the browser-native `confirm()` dialog.
 * Uses the app's BaseModal so it inherits the current theme instead of the
 * OS chrome. Confirm/cancel are real buttons and support a loading state.
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
  icon,
}: ConfirmDialogProps) {
  const isDanger = variant === "danger";
  const resolvedIcon = icon || (isDanger ? "warning" : "help");

  const confirmClasses = isDanger
    ? "bg-red-500 hover:bg-red-600 text-white"
    : "bg-primary hover:bg-primary/90 text-white";

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      size="sm"
      showCloseButton={false}
      closeOnBackdrop={!loading}
      closeOnEscape={!loading}
      title={title}
      icon={
        <span
          className={`material-symbols-outlined text-xl ${
            isDanger ? "text-red-400" : "text-primary"
          }`}
        >
          {resolvedIcon}
        </span>
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-border-subtle text-text-secondary text-sm font-medium hover:bg-surface-container-high transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60 inline-flex items-center gap-2 ${confirmClasses}`}
          >
            {loading && (
              <span className="material-symbols-outlined text-base animate-spin-slow">progress_activity</span>
            )}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm text-text-secondary leading-relaxed">{message}</div>
    </BaseModal>
  );
}
