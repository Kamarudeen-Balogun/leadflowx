"use client";

import { createContext, useContext, ReactNode } from "react";
import { useToast, ToastMessage } from "@/hooks/useToast";
import { ToastContainer } from "./ToastContainer";

interface ToastContextType {
  toasts: ToastMessage[];
  showToast: (message: string, variant?: ToastMessage["variant"], icon?: string) => string;
  removeToast: (id: string) => void;
  success: (message: string) => void;
  info: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  ai: (message: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const toast = useToast();

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer toasts={toast.toasts} onRemove={toast.removeToast} />
    </ToastContext.Provider>
  );
}

export function useToastContext() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToastContext must be used within ToastProvider");
  }
  return context;
}
