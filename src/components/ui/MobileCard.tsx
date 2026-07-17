"use client";

import { haptic } from "@/lib/haptic";

export interface MobileCardProps {
  children: React.ReactNode;
  onClick?: () => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  swipeLeftIcon?: string;
  swipeRightIcon?: string;
  swipeLeftColor?: string;
  swipeRightColor?: string;
  className?: string;
  isSelected?: boolean;
  isRead?: boolean;
}

export function MobileCard({
  children,
  onClick,
  onSwipeLeft,
  onSwipeRight,
  swipeLeftIcon = "delete",
  swipeRightIcon = "check",
  swipeLeftColor = "bg-error",
  swipeRightColor = "bg-success",
  className = "",
  isSelected = false,
  isRead = true,
}: MobileCardProps) {
  const handleClick = () => {
    if (onClick) {
      haptic('light');
      onClick();
    }
  };

  return (
    <div
      className={`
        relative overflow-hidden rounded-xl border transition-all duration-200
        ${isSelected ? "border-primary/50 bg-primary/5" : "border-border-subtle bg-surface-container"}
        ${!isRead ? "border-l-2 border-l-primary" : ""}
        ${onClick ? "cursor-pointer active:scale-[0.98]" : ""}
        ${className}
      `}
      onClick={handleClick}
    >
      {/* Swipe indicators - visible only during swipe */}
      {onSwipeLeft && (
        <div
          className={`absolute right-0 top-0 bottom-0 w-20 ${swipeLeftColor} flex items-center justify-center opacity-0`}
        >
          <span className="material-symbols-outlined text-white">{swipeLeftIcon}</span>
        </div>
      )}
      {onSwipeRight && (
        <div
          className={`absolute left-0 top-0 bottom-0 w-20 ${swipeRightColor} flex items-center justify-center opacity-0`}
        >
          <span className="material-symbols-outlined text-white">{swipeRightIcon}</span>
        </div>
      )}

      {/* Content */}
      <div className="p-3 sm:p-4">{children}</div>
    </div>
  );
}

// Mobile card header with title and badge
export function MobileCardHeader({
  title,
  subtitle,
  badge,
  timestamp,
  icon,
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  timestamp?: string;
  icon?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-2 mb-2">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {icon && (
          <span className="material-symbols-outlined text-text-secondary text-lg shrink-0">
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium text-text-primary truncate">{title}</h3>
          {subtitle && (
            <p className="text-xs text-text-secondary truncate">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {badge}
        {timestamp && (
          <span className="text-[10px] text-text-secondary">{timestamp}</span>
        )}
      </div>
    </div>
  );
}

// Mobile card body for content
export function MobileCardBody({ children }: { children: React.ReactNode }) {
  return <div className="text-sm text-text-secondary">{children}</div>;
}

// Mobile card footer for actions
export function MobileCardFooter({
  children,
  align = "right",
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "between";
}) {
  const alignClasses = {
    left: "justify-start",
    right: "justify-end",
    between: "justify-between",
  };

  return (
    <div className={`flex items-center gap-2 mt-3 pt-3 border-t border-border-subtle ${alignClasses[align]}`}>
      {children}
    </div>
  );
}