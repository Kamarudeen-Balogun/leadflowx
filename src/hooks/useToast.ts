"use client";

import { useState, useCallback } from "react";

export interface ToastMessage {
  id: string;
  message: string;
  icon: string;
  variant: "success" | "info" | "error" | "ai" | "warning";
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((
    message: string,
    variant: ToastMessage["variant"] = "success",
    icon?: string,
  ) => {
    const icons: Record<ToastMessage["variant"], string> = {
      success: "check_circle",
      info: "info",
      error: "error",
      ai: "auto_awesome",
      warning: "warning",
    };

    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newToast: ToastMessage = {
      id,
      message,
      icon: icon || icons[variant],
      variant,
    };

    setToasts((prev) => [...prev, newToast]);

    // Auto-remove after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);

    return id;
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const success = useCallback((message: string) => showToast(message, "success"), [showToast]);
  const info = useCallback((message: string) => showToast(message, "info"), [showToast]);
  const error = useCallback((message: string) => showToast(message, "error"), [showToast]);
  const warning = useCallback((message: string) => showToast(message, "warning"), [showToast]);
  const ai = useCallback((message: string) => showToast(message, "ai"), [showToast]);

  return {
    toasts,
    showToast,
    removeToast,
    success,
    info,
    error,
    warning,
    ai,
  };
}
