"use client";

import { TEMPLATE_CATEGORIES } from "@/lib/workflow-templates-ai";

interface BusinessTypeSelectorProps {
  value: string | null;
  onChange: (key: string) => void;
}

/**
 * Grid of selectable business-type cards. The options come from the workflow
 * template categories so a choice maps directly to available templates.
 */
export function BusinessTypeSelector({ value, onChange }: BusinessTypeSelectorProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {TEMPLATE_CATEGORIES.map((cat) => {
        const selected = value === cat.key;
        return (
          <button
            key={cat.key}
            type="button"
            onClick={() => onChange(cat.key)}
            aria-pressed={selected}
            className={`flex flex-col items-start gap-2 p-4 rounded-xl border text-left transition-all min-h-[44px] ${
              selected
                ? "border-primary bg-primary/10 ring-1 ring-primary"
                : "border-border-subtle bg-surface-container hover:bg-surface-container-high hover:border-border"
            }`}
          >
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
            >
              <span className="material-symbols-outlined text-xl">{cat.icon}</span>
            </span>
            <span className="text-sm font-medium text-text-primary">{cat.name}</span>
            <span className="text-xs text-text-secondary line-clamp-2">
              {cat.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
