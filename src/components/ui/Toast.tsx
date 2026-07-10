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
    success: "border-tertiary/30 bg-tertiary/10",
    info: "border-primary/30 bg-primary/10",
    ai: "border-secondary/30 bg-secondary/10",
  };
  const iconColors = {
    success: "text-tertiary",
    info: "text-primary",
    ai: "text-secondary-light",
  };

  if (!visible) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] animate-toast">
      <div className={`flex items-center gap-3 px-4 py-3 border rounded-xl shadow-2xl ${colors[variant]} bg-surface-container/95 backdrop-blur-md`}>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[variant]}`}>
          <span className={`material-symbols-outlined text-lg ${iconColors[variant]}`}>{icon}</span>
        </div>
        <p className="text-sm font-medium text-text-primary">{message}</p>
        <button onClick={() => { setVisible(false); setTimeout(onClose, 300); }} className="text-text-secondary hover:text-text-primary ml-2 cursor-pointer p-1 rounded-lg hover:bg-surface-container-high transition-colors">
          <span className="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
    </div>
  );
}
