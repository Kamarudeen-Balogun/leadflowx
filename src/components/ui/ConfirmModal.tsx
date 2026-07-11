"use client";

import { useEffect, useState } from "react";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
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
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => setIsMounted(true));
    } else {
      setIsMounted(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const variantStyles = {
    danger: {
      icon: "delete",
      iconBg: "bg-error/20",
      iconColor: "text-error",
      buttonBg: "bg-error hover:bg-error/90",
    },
    warning: {
      icon: "warning",
      iconBg: "bg-warning/20",
      iconColor: "text-warning",
      buttonBg: "bg-warning hover:bg-warning/90",
    },
    info: {
      icon: "info",
      iconBg: "bg-primary/20",
      iconColor: "text-primary-light",
      buttonBg: "bg-primary hover:bg-primary/90",
    },
  };

  const styles = variantStyles[variant];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div 
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isMounted ? 'opacity-100' : 'opacity-0'}`}
        onClick={onCancel}
      />
      
      <div 
        className={`relative w-full max-w-md glass-card p-6 border-border-subtle shadow-2xl transition-all duration-300 ${isMounted ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
      >
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${styles.iconBg}`}>
            <span className={`material-symbols-outlined text-2xl ${styles.iconColor}`}>{styles.icon}</span>
          </div>
          
          <div className="flex-1">
            <h3 className="text-lg font-bold text-text-primary mb-2">{title}</h3>
            <p className="text-sm text-text-secondary leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 rounded-lg border border-border-subtle bg-surface-container/50 hover:bg-surface-container text-text-primary text-sm font-medium transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${styles.buttonBg}`}
          >
            {loading && <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>}
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// Alert Modal for simple notifications
interface AlertModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  buttonLabel?: string;
  variant?: "success" | "error" | "warning" | "info";
  onClose: () => void;
}

export function AlertModal({
  isOpen,
  title,
  message,
  buttonLabel = "OK",
  variant = "info",
  onClose,
}: AlertModalProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => setIsMounted(true));
    } else {
      setIsMounted(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const variantStyles = {
    success: {
      icon: "check_circle",
      iconBg: "bg-success/20",
      iconColor: "text-success",
      buttonBg: "bg-success hover:bg-success/90",
    },
    error: {
      icon: "error",
      iconBg: "bg-error/20",
      iconColor: "text-error",
      buttonBg: "bg-error hover:bg-error/90",
    },
    warning: {
      icon: "warning",
      iconBg: "bg-warning/20",
      iconColor: "text-warning",
      buttonBg: "bg-warning hover:bg-warning/90",
    },
    info: {
      icon: "info",
      iconBg: "bg-primary/20",
      iconColor: "text-primary-light",
      buttonBg: "bg-primary hover:bg-primary/90",
    },
  };

  const styles = variantStyles[variant];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div 
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isMounted ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      
      <div 
        className={`relative w-full max-w-md glass-card p-6 border-border-subtle shadow-2xl transition-all duration-300 ${isMounted ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
      >
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${styles.iconBg}`}>
            <span className={`material-symbols-outlined text-2xl ${styles.iconColor}`}>{styles.icon}</span>
          </div>
          
          <div className="flex-1">
            <h3 className="text-lg font-bold text-text-primary mb-2">{title}</h3>
            <p className="text-sm text-text-secondary leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={onClose}
            className={`w-full py-2.5 rounded-lg text-white text-sm font-semibold transition-colors ${styles.buttonBg}`}
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}