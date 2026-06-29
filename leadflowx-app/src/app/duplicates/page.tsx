"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Toast } from "@/components/ui/Toast";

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

export default function DuplicatesPage() {
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);

  const fetchDuplicates = useCallback(async () => {
    try {
      const res = await fetch("/api/duplicates");
      const data = await res.json();
      setDuplicates(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch duplicates:", err);
      setDuplicates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDuplicates(); }, [fetchDuplicates]);

  const handleDelete = async (id: string) => {
    await fetch(`/api/duplicates?id=${id}`, { method: "DELETE" });
    setDuplicates((prev) => prev.filter((d) => d.id !== id));
    setConfirmDelete(null);
    setToast({ message: "Duplicate removed", icon: "delete", variant: "success" });
  };

  const handleClearAll = async () => {
    await fetch("/api/duplicates?all=true", { method: "DELETE" });
    setDuplicates([]);
    setConfirmClearAll(false);
    setToast({ message: "All duplicates cleared", icon: "cleaning_services", variant: "success" });
  };

  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Duplicate Leads</h1>
          <p className="text-text-secondary text-sm mt-1">
            Leads that matched existing records. {duplicates.length} caught.
          </p>
        </div>
        {duplicates.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => setConfirmClearAll(true)}>
            <span className="material-symbols-outlined text-base">cleaning_services</span>
            Clear All
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">autorenew</span>
        </div>
      ) : duplicates.length === 0 ? (
        <GlassCard className="text-center py-16">
          <span className="material-symbols-outlined text-5xl text-text-secondary/30 mb-3 block">check_circle</span>
          <p className="text-text-secondary">No duplicates caught. All incoming leads are unique.</p>
        </GlassCard>
      ) : (
        <GlassCard>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border-subtle">
                  {["Name", "Email", "Company", "Source", "Matched Lead", "Received", ""].map((h) => (
                    <th key={h} className="text-left py-3 px-3 text-xs uppercase tracking-wider text-text-secondary font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {duplicates.map((dup) => (
                  <tr key={dup.id} className="border-b border-border-subtle/50 hover:bg-surface-container-high/30 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-xs font-semibold">
                          {dup.name.split(" ").map((n) => n[0]).join("")}
                        </div>
                        <span className="font-medium">{dup.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-text-secondary">{dup.email}</td>
                    <td className="py-3 px-3 text-text-secondary">{dup.company || "—"}</td>
                    <td className="py-3 px-3"><StatusBadge label={dup.source} color="gray" /></td>
                    <td className="py-3 px-3">
                      {dup.matchedLeadId ? (
                        <a href={`/leads/${dup.matchedLeadId}`} className="text-primary hover:text-primary-light transition-colors text-xs">
                          View original →
                        </a>
                      ) : "—"}
                    </td>
                    <td className="py-3 px-3 text-text-secondary text-xs">
                      {new Date(dup.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        onClick={() => setConfirmDelete(dup.id)}
                        className="p-1.5 rounded-lg text-text-secondary hover:text-red-400 hover:bg-red-400/10 transition-colors cursor-pointer"
                        title="Remove duplicate"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      <ConfirmModal
        isOpen={confirmDelete !== null}
        title="Remove duplicate"
        message="This will permanently remove this duplicate record. The original lead is unaffected."
        confirmLabel="Remove"
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmModal
        isOpen={confirmClearAll}
        title="Clear all duplicates"
        message={`This will permanently delete all ${duplicates.length} duplicate records. This cannot be undone.`}
        confirmLabel="Clear All"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClearAll(false)}
      />
    </div>
  );
}
