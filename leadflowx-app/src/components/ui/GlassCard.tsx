import { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "ai";
}

export function GlassCard({ children, className = "", variant = "default" }: GlassCardProps) {
  const base =
    variant === "ai"
      ? "ai-insight-card"
      : "glass-card";
  return <div className={`${base} p-5 ${className}`}>{children}</div>;
}
