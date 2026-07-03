"use client";

import { useState } from "react";
import { Button } from "./Button";
import { StatusBadge } from "./StatusBadge";

interface Duplicate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  title: string | null;
  company: string | null;
  source: string;
  matchedLeadId: string | null;
  createdAt: string;
}

interface DuplicatesModalProps {
  duplicates: Duplicate[];
  loading: boolean;
  onRefresh: () => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export function DuplicatesModal({
  duplicates,
  loading,
  onRefresh,
  onDelete,
  onClearAll,
  onClose,
}: DuplicatesModalProps) {
  const [search, setSearch] = useState("");

  const filtered = duplicates.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.email.toLowerCase().includes(search.toLowerCase()) ||
      (d.company && d.company.toLowerCase().includes(search.toLowerCase()))
  );

  const getStatusColor = (source: string): "green" | "purple" | "blue" | "red" | "gray" => {
    if (source === "INBOUND") return "green";
    if (source === "AI_QUALIFYING") return "purple";
    if (source === "HIGH_INTENT") return "blue";
    if (source === "CLOSED_WON" || source === "CLOSED_LOST") return "red";
    return "gray";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface-container w-full sm:max-w-2xl sm:rounded-xl rounded-t-xl border border-border-subtle shadow-2xl flex flex-col max-h-[85vh] animate-slide-up">
        {/* Header */}
        <div className="p-4 pb-3 rounded-t-xl border-b border-border-subtle">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400">content_copy</span>
              <h2 className="text-lg font-bold">Duplicate Leads</h2>
              <StatusBadge
                label={`${duplicates.length} found`}
                color="amber"
              />
            </div>
            <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {/* Search */}
          <div className="relative mt-3">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-lg">search</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search duplicates..."
              className="w-full bg-bg-deep border border-border-subtle rounded-lg pl-10 pr-4 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary-container"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between mt-3">
            <p className="text-xs text-text-secondary">
              {filtered.length} of {duplicates.length} duplicates shown
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={onRefresh}
                disabled={loading}
              >
                <span className={`material-symbols-outlined text-sm ${loading ? "animate-spin" : ""}`}>
                  {loading ? "progress_activity" : "refresh"}
                </span>
                Refresh
              </Button>
              {duplicates.length > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onClearAll}
                  className="bg-red-500/15 text-red-400 hover:bg-red-500/25 border border-red-500/30"
                >
                  <span className="material-symbols-outlined text-sm">delete_sweep</span>
                  Clear All
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Duplicates list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <span className="material-symbols-outlined text-3xl text-text-secondary animate-spin-slow">
                progress_activity
              </span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-4xl text-text-secondary/30 mb-3 block">
                {search ? "search_off" : "check_circle"}
              </span>
              <p className="text-sm text-text-secondary">
                {search ? "No duplicates match your search" : "No duplicate leads found"}
              </p>
            </div>
          ) : (
            filtered.map((dup) => (
              <div
                key={dup.id}
                className="glass-card p-4 rounded-lg border border-border-subtle hover:border-amber-500/30 transition-all group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="text-sm font-semibold truncate">{dup.name}</h3>
                      <StatusBadge
                        label={dup.source}
                        color={getStatusColor(dup.source)}
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-text-secondary truncate">
                        <span className="material-symbols-outlined text-xs mr-1">email</span>
                        {dup.email}
                      </p>
                      {dup.company && (
                        <p className="text-xs text-text-secondary truncate">
                          <span className="material-symbols-outlined text-xs mr-1">work</span>
                          {dup.company}
                        </p>
                      )}
                      {dup.phone && (
                        <p className="text-xs text-text-secondary truncate">
                          <span className="material-symbols-outlined text-xs mr-1">phone</span>
                          {dup.phone}
                        </p>
                      )}
                      {dup.title && (
                        <p className="text-xs text-text-secondary truncate">
                          <span className="material-symbols-outlined text-xs mr-1">badge</span>
                          {dup.title}
                        </p>
                      )}
                    </div>
                    <p className="text-[10px] text-text-tertiary mt-2">
                      Created: {new Date(dup.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      onClick={() => onDelete(dup.id)}
                      className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Remove duplicate"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}