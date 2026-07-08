"use client";

import { useEffect, useState } from "react";

interface ToastProps {
  message: string;
  icon?: string;
  variant?: "success" | "info" | "ai";
  onClose: () => void;
}

export function Toast({ message, icon = "check_circle", variant = "success", onClose }: ToastProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 300);
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const colors = {
    success: "border-tertiary/40 bg-tertiary/10",
    info: "border-primary/40 bg-primary/10",
    ai: "border-secondary/40 bg-secondary/10",
  };
  const iconColors = {
    success: "text-tertiary",
    info: "text-primary-light",
    ai: "text-secondary-light",
  };

  if (!visible) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] animate-toast">
      <div className={`flex items-center gap-3 px-5 py-3.5 border rounded-lg shadow-2xl ${colors[variant]} bg-surface-container/95 backdrop-blur-md`}>
        <span className={`material-symbols-outlined text-xl ${iconColors[variant]}`}>{icon}</span>
        <p className="text-sm font-medium text-text-primary">{message}</p>
        <button onClick={() => { setVisible(false); setTimeout(onClose, 300); }} className="text-text-secondary hover:text-text-primary ml-2 cursor-pointer">
          <span className="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
    </div>
  );
}
