"use client";

import { useState, useRef, useEffect } from "react";
import { haptic } from "@/lib/haptic";

export interface MobileSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  showFilterButton?: boolean;
  onFilterClick?: () => void;
  filterActive?: boolean;
  suggestions?: string[];
  onSuggestionClick?: (suggestion: string) => void;
}

export function MobileSearch({
  value,
  onChange,
  placeholder = "Search...",
  onClear,
  onFocus,
  onBlur,
  autoFocus = false,
  showFilterButton = false,
  onFilterClick,
  filterActive = false,
  suggestions = [],
  onSuggestionClick,
}: MobileSearchProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Handle focus
  const handleFocus = () => {
    haptic("light");
    setIsFocused(true);
    setShowSuggestions(suggestions.length > 0);
    onFocus?.();
  };

  // Handle blur
  const handleBlur = () => {
    setIsFocused(false);
    // Delay hiding suggestions to allow click on them
    setTimeout(() => setShowSuggestions(false), 200);
    onBlur?.();
  };

  // Handle clear
  const handleClear = () => {
    haptic("light");
    onChange("");
    onClear?.();
    inputRef.current?.focus();
  };

  // Handle filter button
  const handleFilterClick = () => {
    haptic("light");
    onFilterClick?.();
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion: string) => {
    haptic("selection");
    onChange(suggestion);
    setShowSuggestions(false);
    onSuggestionClick?.(suggestion);
  };

  // Auto focus on mount
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div className="relative">
      {/* Search Input Container */}
      <div
        className={`
          flex items-center gap-2 px-3 py-2.5 rounded-xl
          bg-surface-container border transition-all duration-200
          ${isFocused ? "border-primary shadow-sm" : "border-border-subtle"}
        `}
      >
        {/* Search Icon */}
        <span className="material-symbols-outlined text-text-secondary text-lg shrink-0">
          search
        </span>

        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-secondary outline-none min-w-0"
        />

        {/* Clear Button */}
        {value && (
          <button
            onClick={handleClear}
            className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center shrink-0 hover:bg-surface-container-highest transition-colors"
          >
            <span className="material-symbols-outlined text-text-secondary text-sm">close</span>
          </button>
        )}

        {/* Filter Button */}
        {showFilterButton && (
          <button
            onClick={handleFilterClick}
            className={`
              w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors
              ${filterActive 
                ? "bg-primary text-white" 
                : "bg-surface-container-high text-text-secondary hover:bg-surface-container-highest"
              }
            `}
          >
            <span className="material-symbols-outlined text-lg">tune</span>
          </button>
        )}
      </div>

      {/* Suggestions Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface-container border border-border-subtle rounded-xl shadow-lg overflow-hidden z-50">
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onClick={() => handleSuggestionClick(suggestion)}
              className="w-full px-4 py-3 text-left text-sm text-text-primary hover:bg-surface-container-high transition-colors flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-text-secondary text-sm">
                history
              </span>
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Mobile search bar for top navigation
export interface MobileSearchBarProps {
  isOpen: boolean;
  onClose: () => void;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: (value: string) => void;
}

export function MobileSearchBar({
  isOpen,
  onClose,
  value,
  onChange,
  placeholder = "Search leads, contacts...",
  onSubmit,
}: MobileSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    haptic("light");
    onSubmit?.(value);
  };

  const handleClose = () => {
    haptic("light");
    onChange("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-bg-deep border-b border-border-subtle animate-slide-down">
      <form onSubmit={handleSubmit} className="flex items-center gap-2 px-4 py-3">
        {/* Back Button */}
        <button
          type="button"
          onClick={handleClose}
          className="w-10 h-10 rounded-lg flex items-center justify-center text-text-secondary hover:bg-surface-container transition-colors"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>

        {/* Search Input */}
        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container">
          <span className="material-symbols-outlined text-text-secondary text-lg">search</span>
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-secondary outline-none min-w-0"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-text-secondary text-sm">close</span>
            </button>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white"
        >
          <span className="material-symbols-outlined">search</span>
        </button>
      </form>
    </div>
  );
}