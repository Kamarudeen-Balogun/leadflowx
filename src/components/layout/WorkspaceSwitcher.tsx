"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

interface Workspace {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

/**
 * Workspace switcher for users who belong to more than one organization.
 * Renders nothing for single-workspace users (the common case), so it stays out
 * of the way until multi-workspace actually applies. Switching POSTs to
 * /api/workspace/switch (updates User.activeOrganizationId) then refreshes so
 * every server component re-resolves against the new active org.
 */
export function WorkspaceSwitcher() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/workspace")
      .then((r) => (r.ok ? r.json() : { workspaces: [] }))
      .then((d) => setWorkspaces(Array.isArray(d.workspaces) ? d.workspaces : []))
      .catch(() => {});
  }, []);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  // Single-workspace users never see the switcher.
  if (workspaces.length < 2) return null;

  const active = workspaces.find((w) => w.active) || workspaces[0];

  const switchTo = async (id: string) => {
    if (id === active.id) {
      setOpen(false);
      return;
    }
    setSwitching(id);
    try {
      const res = await fetch("/api/workspace/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: id }),
      });
      if (res.ok) {
        setOpen(false);
        // Re-fetch server components + client data against the new active org.
        router.refresh();
        // Reflect the change locally so the label updates immediately.
        setWorkspaces((prev) => prev.map((w) => ({ ...w, active: w.id === id })));
      }
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div ref={ref} className="relative px-3 pt-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-surface-container-high/60 border border-border-subtle hover:border-primary/40 transition-colors"
      >
        <span className="w-7 h-7 rounded-md bg-primary/15 flex items-center justify-center text-primary text-xs font-bold shrink-0">
          {(active.name || "?").charAt(0).toUpperCase()}
        </span>
        <span className="flex-1 min-w-0 text-left">
          <span className="block text-xs font-semibold text-text-primary truncate">{active.name}</span>
          <span className="block text-[10px] text-text-secondary capitalize">{active.role}</span>
        </span>
        <span className={`material-symbols-outlined text-base text-text-secondary transition-transform ${open ? "rotate-180" : ""}`}>
          expand_more
        </span>
      </button>

      {open && (
        <div className="absolute left-3 right-3 mt-1 z-50 rounded-lg bg-surface-container-high border border-border-subtle shadow-xl overflow-hidden animate-fade-in">
          <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">Workspaces</p>
          {workspaces.map((w) => (
            <button
              key={w.id}
              onClick={() => switchTo(w.id)}
              disabled={switching !== null}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                w.active ? "bg-primary/10" : "hover:bg-surface-container"
              }`}
            >
              <span className="w-6 h-6 rounded-md bg-primary/15 flex items-center justify-center text-primary text-[10px] font-bold shrink-0">
                {(w.name || "?").charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs font-medium text-text-primary truncate">{w.name}</span>
                <span className="block text-[10px] text-text-secondary capitalize">{w.role}</span>
              </span>
              {switching === w.id ? (
                <span className="material-symbols-outlined text-sm animate-spin text-text-secondary">progress_activity</span>
              ) : w.active ? (
                <span className="material-symbols-outlined text-sm text-primary">check</span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
