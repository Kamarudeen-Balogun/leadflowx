import { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ai";
  size?: "sm" | "md";
  loading?: boolean;
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  const variants = {
    primary: "bg-primary hover:bg-primary/90 text-white shadow-sm hover:shadow-md hover:shadow-primary/20",
    secondary: "bg-transparent border border-border-subtle text-text-secondary hover:text-text-primary hover:border-text-secondary hover:bg-surface-container-high/50",
    ai: "bg-gradient-to-r from-primary to-secondary hover:opacity-90 text-white shadow-sm hover:shadow-lg hover:shadow-secondary/20",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100 ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="material-symbols-outlined text-[1em] animate-spin">progress_activity</span>
      )}
      {children}
    </button>
  );
}
