"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { DuplicatesModal } from "@/components/ui/DuplicatesModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useData } from "@/providers/DataProvider";

function truncate(text: string, words: number): string {
  const w = text.split(/\s+/);
  return w.length <= words ? text : w.slice(0, words).join(" ") + "…";
}

type PipelineStage = "INBOUND" | "AI_QUALIFYING" | "HIGH_INTENT" | "READY_FOR_HUMAN";

interface Lead {
  id: string;
  name: string;
  email: string;
  company?: string;
  source: string;
  pipelineStage: string;
  intentScore: number;
  aiContextSummary?: string;
  aiProcessing: boolean;
  outreachSubject?: string;
  outreachBody?: string;
  outreachConfidence?: number;
}

const columns: { title: string; stage: PipelineStage; color: string; icon: string }[] = [
  { title: "Inbound", stage: "INBOUND", color: "border-t-primary", icon: "input" },
  { title: "AI Qualifying", stage: "AI_QUALIFYING", color: "border-t-secondary", icon: "psychology" },
  { title: "High Intent", stage: "HIGH_INTENT", color: "border-t-tertiary", icon: "trending_up" },
  { title: "Ready for Human", stage: "READY_FOR_HUMAN", color: "border-t-tertiary-light", icon: "person" },
];

function getInitials(name: string): string {
  return name.split(" ").map((p) => p[0]).join("").toUpperCase().slice(0, 2);
}

function StageModal({ stage, leads, onClose, onRefresh }: { stage: typeof columns[0]; leads: Lead[]; onClose: () => void; onRefresh: () => void }) {
  const [search, setSearch] = useState("");
  const [engagingLead, setEngagingLead] = useState<Lead | null>(null);
  const [deleteLeadId, setDeleteLeadId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" } | null>(null);

  const filtered = leads.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      (l.company?.toLowerCase() || "").includes(search.toLowerCase()) ||
      l.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleDeleteLead = async () => {
    if (!deleteLeadId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/leads/${deleteLeadId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      setToast({ message: "Lead deleted", icon: "delete", variant: "success" });
      setShowDeleteConfirm(false);
      setDeleteLeadId(null);
      onRefresh();
    } catch {
      setToast({ message: "Failed to delete lead", icon: "error", variant: "info" });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isDeleting && setShowDeleteConfirm(false)} />
          <div className="relative glass-card w-full max-w-sm p-5 mx-4 border-border-subtle shadow-2xl animate-scale-in">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0 text-red-400">
                <span className="material-symbols-outlined">delete</span>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm mb-1">Delete Lead</h3>
                <p className="text-xs text-text-secondary">Are you sure you want to delete this lead? This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="secondary" size="sm" onClick={() => setShowDeleteConfirm(false)} disabled={isDeleting}>Cancel</Button>
              <button
                type="button"
                onClick={handleDeleteLead}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 rounded-lg font-semibold transition-all duration-150 active:scale-[0.96] cursor-pointer px-3 py-1.5 text-xs bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <>
                    <div className="w-3 h-3 border border-white/50 border-t-white rounded-full animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">delete_forever</span>
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      
      <div className="relative bg-surface-container w-full sm:max-w-lg sm:rounded-xl rounded-t-xl border border-border-subtle shadow-2xl flex flex-col max-h-[85vh] animate-slide-up">
        {/* Header */}
        <div className={`border-t-2 ${stage.color} p-4 pb-3 rounded-t-xl`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">{stage.icon}</span>
              <h2 className="text-lg font-bold">{stage.title}</h2>
              <span className="text-xs text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded-full">
                {leads.length}
              </span>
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
              placeholder="Search by name, company, email..."
              className="w-full bg-bg-deep border border-border-subtle rounded-lg pl-10 pr-4 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary-container"
            />
          </div>
        </div>

        {/* Lead list */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 sm:space-y-3">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-text-secondary py-8">
              {search ? "No leads match your search" : "No leads in this stage"}
            </p>
          ) : (
            filtered.map((lead) => (
              <div
                key={lead.id}
                className="glass-card p-2.5 sm:p-3 transition-all group relative cursor-pointer hover:border-primary/30 hover:bg-primary/5 hover:shadow-md hover:shadow-primary/10 active:scale-[0.98]"
              >
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-[10px] sm:text-xs font-semibold shrink-0">
                    {getInitials(lead.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{lead.name}</p>
                    <p className="text-[10px] sm:text-xs text-text-secondary truncate">{lead.company}</p>
                  </div>
                  {lead.intentScore > 0 && (
                    <span className="text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary-light shrink-0">
                      {lead.intentScore}
                    </span>
                  )}
                  {/* Action buttons - always visible */}
                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-[10px] sm:text-xs font-medium"
                      title="View lead details"
                    >
                      <span className="material-symbols-outlined text-xs sm:text-sm">visibility</span>
                      <span className="hidden sm:inline">View</span>
                    </Link>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDeleteLeadId(lead.id);
                        setShowDeleteConfirm(true);
                      }}
                      className="p-1 sm:p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                      title="Delete lead"
                    >
                      <span className="material-symbols-outlined text-xs sm:text-sm">delete</span>
                    </button>
                  </div>
                </div>
                {lead.aiContextSummary && (
                  <p className="text-[10px] sm:text-xs text-secondary-light/80 mt-1.5 sm:mt-2 line-clamp-2 pl-10 sm:pl-11">{truncate(lead.aiContextSummary, 12)}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {engagingLead && (
        <EngageModal lead={engagingLead} onClose={() => setEngagingLead(null)} />
      )}
    </div>
  );
}

function EngageModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" } | null>(null);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch("/api/email-accounts")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const accts = Array.isArray(data) ? data : [];
        setAccounts(accts);
        if (accts.length > 0) setSelectedAccount(accts[0].id);
        setAccountsLoading(false);
      })
      .catch(() => setAccountsLoading(false));
  }, []);

  const handleSend = async () => {
    if (!selectedAccount && accounts.length === 0) {
      setToast({ message: "No email accounts configured", icon: "error", variant: "info" });
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/sequence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateStyle: "professional", emailAccountId: selectedAccount, intervalValue: 5, intervalUnit: "minutes", useAI: true }),
      });
      if (!res.ok) throw new Error("Failed to send");
      setToast({ message: `Email sent to ${lead.email}`, icon: "send", variant: "success" });
      setTimeout(onClose, 2000);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to send", icon: "error", variant: "info" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      <div className="relative glass-card w-full max-w-sm p-5 mx-4 border-border-subtle shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">Engage — {lead.name}</h3>
          <button onClick={onClose}><span className="material-symbols-outlined">close</span></button>
        </div>
        {lead.outreachSubject ? (
          <>
            <p className="text-xs text-text-secondary mb-3">{lead.company} • Intent: {lead.intentScore}/100</p>
            <div className="bg-bg-deep rounded-lg p-3 border border-border-subtle mb-3">
              <p className="text-xs font-semibold text-text-secondary mb-1">Subject:</p>
              <p className="text-sm font-medium">{lead.outreachSubject}</p>
            </div>
            {accounts.length > 0 && (
              <select value={selectedAccount} onChange={(e) => setSelectedAccount(e.target.value)} className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm mb-3">
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.email}</option>)}
              </select>
            )}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onClose} disabled={sending}>Cancel</Button>
              <Button variant="ai" className="flex-1 justify-center" onClick={handleSend} disabled={sending}>
                <span className={`material-symbols-outlined text-base ${sending ? "animate-spin" : ""}`}>{sending ? "progress_activity" : "send"}</span>
                {sending ? "Sending..." : "Send"}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-text-secondary text-center py-4">No outreach draft ready yet.</p>
        )}
      </div>
    </div>
  );
}

function PipelineContent() {
  const searchParams = useSearchParams();
  const showDuplicatesParam = searchParams.get("showDuplicates");
  
  // Use global DataProvider
  const { leads, loading, refreshLeads, removeLead } = useData();
  
  const [openStage, setOpenStage] = useState<PipelineStage | null>(null);
  const [closedView, setClosedView] = useState<"won" | "lost" | null>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);
  
  // Read showDuplicates from query parameter on mount
  useEffect(() => {
    if (showDuplicatesParam === "true") {
      setShowDuplicates(true);
    }
  }, [showDuplicatesParam]);
  const [duplicates, setDuplicates] = useState<{ id: string; name: string; email: string; phone: string | null; title: string | null; company: string | null; source: string; matchedLeadId: string | null; createdAt: string }[]>([]);
  const [loadingDuplicates, setLoadingDuplicates] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);

  useEffect(() => {
    if (showDuplicates) {
      fetch("/api/duplicates")
        .then((res) => res.json())
        .then((data) => setDuplicates(Array.isArray(data) ? data : []))
        .catch(() => setDuplicates([]))
        .finally(() => setLoadingDuplicates(false));
    }
  }, [showDuplicates]);

  if (loading) {
    return (
      <div className="max-w-full mx-auto animate-fade-in">
        <div className="mb-6">
          <h1 className="text-headline-xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-text-secondary text-sm mt-1">Tap a stage to view leads</p>
        </div>
        <div className="flex items-center justify-center min-h-[60vh]">
          <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-full mx-auto animate-fade-in">
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-headline-xl font-bold tracking-tight">Pipeline</h1>
            <p className="text-text-secondary text-xs sm:text-sm mt-0.5 sm:mt-1">Tap a stage to view leads</p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0 -mx-3 px-3 sm:mx-0 sm:px-0">
            <button
              onClick={() => setShowDuplicates(true)}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-xs sm:text-sm">content_copy</span>
              <span className="hidden sm:inline">Duplicates</span>
              <span className="sm:hidden">Dup</span>
              <span className="ml-0.5">({duplicates.length > 0 ? duplicates.length : "0"})</span>
            </button>
            <button
              onClick={() => setClosedView("won")}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-xs sm:text-sm">trophy</span>
              <span className="hidden sm:inline">Won</span>
              <span className="sm:hidden">Won</span>
              <span className="ml-0.5">({leads.filter((l) => (l.pipelineStage as string) === "CLOSED_WON").length})</span>
            </button>
            <button
              onClick={() => setClosedView("lost")}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-xs sm:text-sm">archive</span>
              <span className="hidden sm:inline">Lost</span>
              <span className="sm:hidden">Lost</span>
              <span className="ml-0.5">({leads.filter((l) => (l.pipelineStage as string) === "CLOSED_LOST").length})</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {columns.map((col) => {
          const colLeads = leads.filter((l) => l.pipelineStage === col.stage);
          return (
            <button
              key={col.stage}
              onClick={() => setOpenStage(col.stage)}
              className="glass-card p-4 text-left hover:border-primary/30 transition-all active:scale-[0.98]"
            >
              <div className={`border-t-2 ${col.color} rounded-t-lg pt-3 mb-3`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="material-symbols-outlined text-primary text-xl">{col.icon}</span>
                  <h2 className="text-sm font-semibold">{col.title}</h2>
                </div>
                <p className="text-2xl font-bold">{colLeads.length}</p>
                <p className="text-xs text-text-secondary mt-1">
                  {colLeads.length === 0 ? "No leads" : colLeads.length === 1 ? "1 lead" : `${colLeads.length} leads`}
                </p>
              </div>
              {/* Preview: show first 2 leads */}
              <div className="space-y-2">
                {colLeads.slice(0, 2).map((lead) => (
                  <div key={lead.id} className="flex items-center gap-2 text-xs">
                    <div className="w-6 h-6 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary font-semibold shrink-0">
                      {getInitials(lead.name).charAt(0)}
                    </div>
                    <span className="truncate">{lead.name}</span>
                  </div>
                ))}
                {colLeads.length > 2 && (
                  <p className="text-xs text-text-secondary">+{colLeads.length - 2} more</p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {openStage && (
        <StageModal
          stage={columns.find((c) => c.stage === openStage)!}
          leads={leads.filter((l) => l.pipelineStage === openStage)}
          onClose={() => setOpenStage(null)}
          onRefresh={() => refreshLeads(true)}
        />
      )}

      {showDuplicates && (
        <DuplicatesModal
          duplicates={duplicates}
          loading={loadingDuplicates}
          onRefresh={() => {
            fetch("/api/duplicates")
              .then((res) => res.json())
              .then((data) => setDuplicates(Array.isArray(data) ? data : []))
              .catch(() => setDuplicates([]));
          }}
          onDelete={(id: string) => {
            fetch(`/api/duplicates?id=${id}`, { method: "DELETE" })
              .then(() => {
                setDuplicates((prev) => prev.filter((d) => d.id !== id));
                setToast({ message: "Duplicate removed", icon: "delete", variant: "success" });
              })
              .catch(() => setToast({ message: "Failed to remove duplicate", icon: "error", variant: "info" }));
          }}
          onClearAll={() => {
            setConfirmClearAll(true);
          }}
          onClose={() => setShowDuplicates(false)}
        />
      )}

      {closedView && (
        <ClosedLeadsModal
          type={closedView}
          leads={leads.filter((l) => (l.pipelineStage as string) === (closedView === "won" ? "CLOSED_WON" : "CLOSED_LOST"))}
          onClose={() => setClosedView(null)}
          onReopen={(leadId) => {
            fetch(`/api/leads/${leadId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ pipelineStage: "INBOUND" }),
            }).then(() => refreshLeads(true));
          }}
        />
      )}

      <ConfirmModal
        isOpen={confirmDelete !== null}
        title="Remove duplicate"
        message="This will permanently remove this duplicate record. The original lead is unaffected."
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmDelete) {
            fetch(`/api/duplicates?id=${confirmDelete}`, { method: "DELETE" })
              .then(() => {
                setDuplicates((prev) => prev.filter((d) => d.id !== confirmDelete));
                setToast({ message: "Duplicate removed", icon: "delete", variant: "success" });
              })
              .catch(() => setToast({ message: "Failed to remove duplicate", icon: "error", variant: "info" }));
            setConfirmDelete(null);
          }
        }}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmModal
        isOpen={confirmClearAll}
        title="Clear all duplicates"
        message={`This will permanently delete all ${duplicates.length} duplicate records. This cannot be undone.`}
        confirmLabel="Clear All"
        onConfirm={() => {
          fetch("/api/duplicates?all=true", { method: "DELETE" })
            .then(() => {
              setDuplicates([]);
              setConfirmClearAll(false);
              setToast({ message: "All duplicates cleared", icon: "cleaning_services", variant: "success" });
            })
            .catch(() => setToast({ message: "Failed to clear duplicates", icon: "error", variant: "info" }));
        }}
        onCancel={() => setConfirmClearAll(false)}
      />

      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
    </div>
  );
}

function ClosedLeadsModal({
  type,
  leads,
  onClose,
  onReopen,
}: {
  type: "won" | "lost";
  leads: Lead[];
  onClose: () => void;
  onReopen: (leadId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [reopeningId, setReopeningId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" } | null>(null);
  
  const filtered = leads.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.company?.toLowerCase().includes(search.toLowerCase()) ||
      l.email.toLowerCase().includes(search.toLowerCase())
  );

  const isWon = type === "won";
  
  const handleReopen = async (leadId: string) => {
    setReopeningId(leadId);
    try {
      await onReopen(leadId);
      setToast({ message: "Lead reopened successfully", icon: "check_circle", variant: "success" });
    } catch {
      setToast({ message: "Failed to reopen lead", icon: "error", variant: "info" });
    } finally {
      setReopeningId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      <div className="relative bg-surface-container w-full sm:max-w-lg sm:rounded-xl rounded-t-xl border border-border-subtle shadow-2xl flex flex-col max-h-[85vh] animate-slide-up">
        {/* Header */}
        <div className={`p-4 pb-3 rounded-t-xl border-b border-border-subtle ${isWon ? "border-t-2 border-t-emerald-400" : "border-t-2 border-t-red-400"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined ${isWon ? "text-emerald-400" : "text-red-400"}`}>
                {isWon ? "trophy" : "archive"}
              </span>
              <h2 className="text-lg font-bold">{isWon ? "Won Leads" : "Lost Leads"}</h2>
              <span className="text-xs text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded-full">
                {leads.length}
              </span>
            </div>
            <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div className="relative mt-3">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-lg">search</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search closed leads..."
              className="w-full bg-bg-deep border border-border-subtle rounded-lg pl-9 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
            />
          </div>
        </div>

        {/* Lead list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-8">
              <span className="material-symbols-outlined text-3xl text-text-secondary/30 mb-2 block">
                {isWon ? "trophy" : "archive"}
              </span>
              <p className="text-sm text-text-secondary">No {isWon ? "won" : "lost"} leads yet</p>
            </div>
          ) : (
            filtered.map((lead) => (
              <Link
                key={lead.id}
                href={`/leads/${lead.id}`}
                className="flex items-center justify-between p-3 rounded-lg bg-surface-container/50 hover:bg-surface-container-high border border-border-subtle transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                    {getInitials(lead.name).charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{lead.name}</p>
                    <p className="text-xs text-text-secondary truncate">{lead.company || lead.email}</p>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    handleReopen(lead.id);
                  }}
                  disabled={reopeningId === lead.id}
                  className="shrink-0 ml-2 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-primary/15 text-primary-light border border-primary/30 hover:bg-primary/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  title="Move back to pipeline"
                >
                  {reopeningId === lead.id ? (
                    <>
                      <div className="w-3 h-3 border border-primary-light/50 border-t-primary-light rounded-full animate-spin" />
                      <span>Opening...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-xs">reopen</span>
                      <span>Reopen</span>
                    </>
                  )}
                </button>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function PipelinePage() {
  return (
    <Suspense fallback={
      <div className="max-w-full mx-auto animate-fade-in">
        <div className="mb-6">
          <h1 className="text-headline-xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-text-secondary text-sm mt-1">Tap a stage to view leads</p>
        </div>
        <div className="flex items-center justify-center min-h-[60vh]">
          <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
        </div>
      </div>
    }>
      <PipelineContent />
    </Suspense>
  );
}