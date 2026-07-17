"use client";

import { useState } from "react";
import { haptic } from "@/lib/haptic";

export interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (item: T) => React.ReactNode;
  mobileLabel?: string;
  hideOnMobile?: boolean;
  priority?: "high" | "medium" | "low";
}

export interface MobileTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
  emptyIcon?: string;
  isLoading?: boolean;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  stickyHeader?: boolean;
}

export function MobileTable<T extends Record<string, any>>({
  data,
  columns,
  keyExtractor,
  onRowClick,
  emptyMessage = "No data available",
  emptyIcon = "inbox",
  isLoading = false,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  stickyHeader = true,
}: MobileTableProps<T>) {
  const handleRowClick = (item: T) => {
    if (onRowClick) {
      haptic("light");
      onRowClick(item);
    }
  };

  const handleSelect = (id: string) => {
    haptic("selection");
    if (onSelectionChange) {
      const newSelection = selectedIds.includes(id)
        ? selectedIds.filter((i) => i !== id)
        : [...selectedIds, id];
      onSelectionChange(newSelection);
    }
  };

  // Sort columns by priority for mobile
  const sortedColumns = [...columns].sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const aPriority = priorityOrder[a.priority || "medium"];
    const bPriority = priorityOrder[b.priority || "medium"];
    return aPriority - bPriority;
  });

  // Filter columns for mobile view
  const mobileColumns = sortedColumns.filter((col) => !col.hideOnMobile);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-12">
        <span className="material-symbols-outlined text-5xl text-text-secondary block mx-auto mb-4">
          {emptyIcon}
        </span>
        <p className="text-text-secondary">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border-subtle">
              {selectable && (
                <th className="w-10 px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === data.length && data.length > 0}
                    onChange={() => {
                      if (selectedIds.length === data.length) {
                        onSelectionChange?.([]);
                      } else {
                        onSelectionChange?.(data.map(keyExtractor));
                      }
                    }}
                    className="rounded border-border-subtle"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase tracking-wider ${
                    stickyHeader ? "sticky top-0 bg-surface-container" : ""
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {data.map((item) => {
              const id = keyExtractor(item);
              const isSelected = selectedIds.includes(id);

              return (
                <tr
                  key={id}
                  onClick={() => handleRowClick(item)}
                  className={`hover:bg-surface-container/50 transition-colors ${
                    onRowClick ? "cursor-pointer" : ""
                  } ${isSelected ? "bg-primary/5" : ""}`}
                >
                  {selectable && (
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelect(id)}
                        className="rounded border-border-subtle"
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={String(col.key)} className="px-4 py-3 text-sm text-text-primary">
                      {col.render
                        ? col.render(item)
                        : String(item[col.key as keyof T] ?? "")}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {data.map((item) => {
          const id = keyExtractor(item);
          const isSelected = selectedIds.includes(id);

          return (
            <div
              key={id}
              onClick={() => handleRowClick(item)}
              className={`
                bg-surface-container border rounded-xl p-4 transition-all
                ${isSelected ? "border-primary/50 bg-primary/5" : "border-border-subtle"}
                ${onRowClick ? "cursor-pointer active:scale-[0.98]" : ""}
              `}
            >
              {/* Selection checkbox */}
              {selectable && (
                <div className="flex items-center justify-between mb-3" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleSelect(id)}
                      className="rounded border-border-subtle"
                    />
                    <span className="text-xs text-text-secondary">Select</span>
                  </div>
                </div>
              )}

              {/* Mobile stacked fields */}
              <div className="space-y-2">
                {mobileColumns.map((col) => (
                  <div key={String(col.key)} className="flex justify-between items-start gap-2">
                    <span className="text-xs text-text-secondary shrink-0">
                      {col.mobileLabel || col.header}
                    </span>
                    <span className="text-sm text-text-primary text-right">
                      {col.render
                        ? col.render(item)
                        : String(item[col.key as keyof T] ?? "—")}
                    </span>
                  </div>
                ))}
              </div>

              {/* Expand indicator */}
              {onRowClick && (
                <div className="flex justify-center mt-3 pt-3 border-t border-border-subtle">
                  <span className="material-symbols-outlined text-text-secondary text-sm">
                    expand_more
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

// Mobile-friendly list item component
export function MobileListItem({
  primary,
  secondary,
  tertiary,
  leading,
  trailing,
  onClick,
  isSelected = false,
}: {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
  tertiary?: React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  isSelected?: boolean;
}) {
  const handleClick = () => {
    if (onClick) {
      haptic("light");
      onClick();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`
        flex items-center gap-3 p-4 border-b border-border-subtle transition-colors
        ${onClick ? "cursor-pointer hover:bg-surface-container/50 active:bg-surface-container" : ""}
        ${isSelected ? "bg-primary/5" : "bg-transparent"}
      `}
    >
      {/* Leading icon/avatar */}
      {leading && <div className="shrink-0">{leading}</div>}

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-text-primary truncate">{primary}</div>
        {secondary && (
          <div className="text-xs text-text-secondary truncate mt-0.5">{secondary}</div>
        )}
        {tertiary && (
          <div className="text-xs text-text-secondary mt-1">{tertiary}</div>
        )}
      </div>

      {/* Trailing content */}
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}