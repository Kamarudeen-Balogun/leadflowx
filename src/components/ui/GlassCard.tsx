import { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  variant?: "default" | "ai";
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export function GlassCard({ children, className = "", variant = "default", onClick }: GlassCardProps) {
  const base =
    variant === "ai"
      ? "ai-insight-card"
      : "glass-card";
  return <div className={`${base} p-3 sm:p-5 ${className}`} onClick={onClick}>{children}</div>;
}
