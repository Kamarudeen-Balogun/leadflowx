"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";

function truncate(text: string, words: number): string {
  const w = text.split(/\s+/);
  return w.length <= words ? text : w.slice(0, words).join(" ") + "…";
}

type PipelineStage = "INBOUND" | "AI_QUALIFYING" | "HIGH_INTENT" | "READY_FOR_HUMAN";

interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  company: string;
  location: string;
  linkedin: string;
  source: string;
  pipelineStage: PipelineStage;
  intentScore: number;
  aiContextSummary?: string;
  aiSignals: string[];
  outreachSubject?: string;
  outreachBody?: string;
  outreachConfidence?: number;
  aiProcessing: boolean;
  lastActive: string;
  createdAt: string;
}

const columns: { title: string; stage: PipelineStage; color: string; borderColor: string }[] = [
  { title: "Inbound", stage: "INBOUND", color: "border-t-primary", borderColor: "bg-primary" },
  { title: "AI Qualifying", stage: "AI_QUALIFYING", color: "border-t-secondary", borderColor: "bg-secondary" },
  { title: "High Intent", stage: "HIGH_INTENT", color: "border-t-tertiary", borderColor: "bg-tertiary" },
  { title: "Ready for Human", stage: "READY_FOR_HUMAN", color: "border-t-tertiary-light", borderColor: "bg-tertiary-light" },
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function EngageModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [selectedStyle, setSelectedStyle] = useState("professional");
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
    if (accountsLoading) {
      setToast({ message: "Loading email accounts...", icon: "info", variant: "info" });
      return;
    }
    if (!selectedAccount && accounts.length === 0) {
      setToast({ message: "No email accounts configured. Add one in Email Setup.", icon: "error", variant: "info" });
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/sequence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateStyle: selectedStyle,
          emailAccountId: selectedAccount,
          intervalValue: 2,
          intervalUnit: "days",
          useAI: true,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to send");
      }

      setToast({ message: `Email sent to ${lead.email}`, icon: "send", variant: "success" });
      setTimeout(() => onClose(), 2000);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to send email", icon: "error", variant: "info" });
    } finally {
      setSending(false);
    }
  };

  const styles = [
    { id: "professional", name: "Professional", color: "#3B82F6" },
    { id: "minimal", name: "Minimal", color: "#6B7280" },
    { id: "bold", name: "Bold", color: "#EF4444" },
    { id: "elegant", name: "Elegant", color: "#8B5CF6" },
    { id: "friendly", name: "Friendly", color: "#10B981" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => { setToast(null); onClose(); }} />}
      <div className="relative glass-card w-full max-w-lg p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold">
              {getInitials(lead.name)}
            </div>
            <div>
              <h2 className="text-lg font-semibold">Engage — {lead.name}</h2>
              <p className="text-xs text-text-secondary">{lead.company} • Intent: {lead.intentScore}/100</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {lead.outreachSubject && lead.outreachBody ? (
          <>
            <div className="bg-bg-deep rounded-lg p-4 border border-border-subtle mb-4">
              <p className="text-xs text-text-secondary mb-1 font-semibold">Subject:</p>
              <p className="text-sm font-medium mb-3">{lead.outreachSubject}</p>
              <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-line">{lead.outreachBody}</p>
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs text-text-secondary flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-secondary">psychiatry</span>
                Agent drafted • {lead.outreachConfidence}% Confidence
              </span>
            </div>

            <div className="mb-4">
              <p className="text-xs text-text-secondary font-semibold mb-2">Email Style:</p>
              <div className="grid grid-cols-5 gap-2">
                {styles.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`p-2 rounded-lg border-2 transition-all text-center ${
                      selectedStyle === style.id
                        ? "border-primary bg-primary/10"
                        : "border-border-subtle hover:border-text-secondary/40"
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full mx-auto mb-1" style={{ background: style.color }} />
                    <span className="text-[10px] font-medium">{style.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {accounts.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-text-secondary font-semibold mb-2">Send From:</p>
                <select
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                >
                  {accounts.map((acct) => (
                    <option key={acct.id} value={acct.id}>
                      {acct.email} ({acct.provider})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex gap-3">
              <Button variant="secondary" onClick={onClose} disabled={sending}>Cancel</Button>
              <Link href={`/leads/${lead.id}#outreach`} className="flex-1">
                <Button variant="secondary" className="w-full justify-center">
                  <span className="material-symbols-outlined text-base">edit</span>
                  Edit Draft
                </Button>
              </Link>
              <Button variant="ai" className="flex-1 justify-center" onClick={handleSend} disabled={sending}>
                <span className={`material-symbols-outlined text-base ${sending ? "animate-spin" : ""}`}>
                  {sending ? "progress_activity" : "send"}
                </span>
                {sending ? "Sending..." : "Send Now"}
              </Button>
            </div>
          </>
        ) : (
          <div className="text-center py-6">
            <span className="material-symbols-outlined text-4xl text-secondary/40 mb-3 block animate-spin-slow">psychology</span>
            <p className="text-sm text-text-secondary mb-4">No outreach draft ready yet. AI agents are still enriching this lead.</p>
            <Link href={`/leads/${lead.id}`}>
              <Button variant="primary">View Lead Details</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function PipelineCard({ lead, onEngage, onDragStart }: { lead: Lead; onEngage: (lead: Lead) => void; onDragStart: (e: React.DragEvent, lead: Lead) => void }) {
  if (lead.aiProcessing) {
    return (
      <Link href={`/leads/${lead.id}`}>
        <div className="glass-card p-4 relative overflow-hidden glow-border cursor-pointer hover:brightness-110 transition-all">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-secondary/10 to-transparent animate-shimmer" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-secondary text-lg animate-spin-slow">auto_awesome</span>
              <span className="text-sm font-semibold">{lead.name}</span>
            </div>
            <p className="text-xs text-text-secondary mb-2">{lead.company}</p>
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <div className="w-full bg-surface-container-highest rounded-full h-1.5">
                <div className="bg-gradient-to-r from-secondary to-primary h-full rounded-full w-[65%] transition-all" />
              </div>
              <span>65%</span>
            </div>
            <p className="text-xs text-secondary-light mt-2">{lead.aiContextSummary ? truncate(lead.aiContextSummary, 12) : "Processing..."}</p>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, lead)}
      className="glass-card p-4 hover:bg-surface-container-high/50 transition-all group cursor-grab active:cursor-grabbing"
    >
      <Link href={`/leads/${lead.id}`} className="block" draggable={false}>
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-xs font-semibold group-hover:bg-primary/15 group-hover:text-primary-light transition-colors">
              {getInitials(lead.name)}
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight group-hover:text-primary transition-colors">{lead.name}</p>
              <p className="text-xs text-text-secondary">{lead.company}</p>
            </div>
          </div>
          {lead.intentScore > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary-light">
              {lead.intentScore}/100
            </span>
          )}
        </div>
        {lead.source && !lead.aiContextSummary && (
          <p className="text-xs text-text-secondary mb-2">via {lead.source}</p>
        )}
        {lead.aiContextSummary && (
          <p className="text-xs text-secondary-light/80 mt-2 leading-relaxed border-l-2 border-secondary/30 pl-2">
            {truncate(lead.aiContextSummary, 15)}
          </p>
        )}
      </Link>
      {lead.intentScore >= 80 && (
        <div className="flex gap-2 mt-3">
          <Link href={`/leads/${lead.id}`}>
            <Button variant="secondary" size="sm">Review</Button>
          </Link>
          <Button variant="ai" size="sm" onClick={() => onEngage(lead)}>Engage</Button>
        </div>
      )}
    </div>
  );
}

export default function PipelinePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [engagingLead, setEngagingLead] = useState<Lead | null>(null);
  const [draggedLead, setDraggedLead] = useState<Lead | null>(null);
  const [dropTarget, setDropTarget] = useState<PipelineStage | null>(null);
  const [movingStage, setMovingStage] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" } | null>(null);
  const dragCountRef = useRef(0);

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch("/api/leads");
      if (!res.ok) throw new Error(`Failed to fetch leads: ${res.status}`);
      const data: Lead[] = await res.json();
      setLeads(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleDragStart = (e: React.DragEvent, lead: Lead) => {
    setDraggedLead(lead);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", lead.id);
    const el = e.currentTarget as HTMLElement;
    el.style.opacity = "0.5";
  };

  const handleDragEnd = (e: React.DragEvent) => {
    const el = e.currentTarget as HTMLElement;
    el.style.opacity = "1";
    setDraggedLead(null);
    setDropTarget(null);
    dragCountRef.current = 0;
  };

  const handleDragEnter = (e: React.DragEvent, stage: PipelineStage) => {
    e.preventDefault();
    dragCountRef.current++;
    setDropTarget(stage);
  };

  const handleDragLeave = (e: React.DragEvent, stage: PipelineStage) => {
    e.preventDefault();
    dragCountRef.current--;
    if (dragCountRef.current === 0) {
      setDropTarget(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e: React.DragEvent, targetStage: PipelineStage) => {
    e.preventDefault();
    setDropTarget(null);
    dragCountRef.current = 0;

    if (!draggedLead || draggedLead.aiProcessing) return;
    if (draggedLead.pipelineStage === targetStage) return;

    const oldStage = draggedLead.pipelineStage;
    setMovingStage(draggedLead.id);

    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === draggedLead.id ? { ...l, pipelineStage: targetStage } : l))
    );

    try {
      const res = await fetch(`/api/leads/${draggedLead.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pipelineStage: targetStage }),
      });

      if (!res.ok) throw new Error("Failed to update stage");

      const targetCol = columns.find((c) => c.stage === targetStage);
      setToast({
        message: `Moved ${draggedLead.name} to ${targetCol?.title || targetStage}`,
        icon: "check_circle",
        variant: "success",
      });
    } catch {
      // Revert on failure
      setLeads((prev) =>
        prev.map((l) => (l.id === draggedLead.id ? { ...l, pipelineStage: oldStage } : l))
      );
      setToast({ message: "Failed to move lead", icon: "error", variant: "info" });
    } finally {
      setDraggedLead(null);
      setMovingStage(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-full mx-auto animate-fade-in">
        <div className="mb-6">
          <h1 className="text-headline-xl font-bold tracking-tight">Pipeline</h1>
          <p className="text-text-secondary text-sm mt-1">Autonomous lead flow across stages</p>
        </div>
        <div className="flex items-center justify-center min-h-[calc(100vh-200px)]">
          <div className="flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
            <p className="text-sm text-text-secondary">Loading pipeline...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-full mx-auto animate-fade-in">
      {toast && (
        <Toast
          message={toast.message}
          icon={toast.icon}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      <div className="mb-6">
        <h1 className="text-headline-xl font-bold tracking-tight">Pipeline</h1>
        <p className="text-text-secondary text-sm mt-1">Drag leads between stages to update their status</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 sm:min-h-[calc(100vh-200px)]">
        {columns.map((col) => {
          const colLeads = leads.filter((l) => l.pipelineStage === col.stage);
          const isDropTarget = dropTarget === col.stage;

          return (
            <div
              key={col.stage}
              className="flex flex-col"
              onDragEnter={(e) => handleDragEnter(e, col.stage)}
              onDragLeave={(e) => handleDragLeave(e, col.stage)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.stage)}
            >
              <div className={`border-t-2 ${col.color} rounded-t-lg mb-3 pt-3 px-1 transition-colors ${isDropTarget ? "bg-surface-container/50" : ""}`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wider">{col.title}</h2>
                  <span className="text-xs text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded-full">
                    {colLeads.length}
                  </span>
                </div>
              </div>
              <div
                className={`space-y-3 rounded-lg transition-all p-2 -m-2 sm:flex-1 sm:space-y-3 max-h-[50vh] sm:max-h-none overflow-y-auto ${
                  isDropTarget
                    ? "bg-surface-container/30 ring-2 ring-primary/30 ring-inset"
                    : ""
                }`}
              >
                {colLeads.length > 0 ? (
                  colLeads.map((lead) => (
                    <div key={lead.id} onDragEnd={handleDragEnd}>
                      <PipelineCard
                        lead={lead}
                        onEngage={setEngagingLead}
                        onDragStart={handleDragStart}
                      />
                    </div>
                  ))
                ) : (
                  <div className={`text-center py-8 rounded-lg border-2 border-dashed transition-colors ${
                    isDropTarget ? "border-primary/40 bg-primary/5" : "border-border-subtle/30"
                  }`}>
                    <p className="text-xs text-text-secondary">
                      {isDropTarget ? "Drop here" : "No leads"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {engagingLead && (
        <EngageModal lead={engagingLead} onClose={() => setEngagingLead(null)} />
      )}
    </div>
  );
}
