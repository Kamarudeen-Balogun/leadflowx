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
    <div className="fixed top-20 right-8 z-[100] animate-toast">
      <div className={`glass-overlay flex items-center gap-3 px-4 py-3 border ${colors[variant]} shadow-xl shadow-black/30`}>
        <span className={`material-symbols-outlined text-lg ${iconColors[variant]}`}>{icon}</span>
        <p className="text-sm font-medium">{message}</p>
        <button onClick={() => { setVisible(false); setTimeout(onClose, 300); }} className="text-text-secondary hover:text-text-primary ml-2 cursor-pointer">
          <span className="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
    </div>
  );
}
