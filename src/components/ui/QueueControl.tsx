"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

interface QueueItem {
  id: string;
  leadId: string;
  status: string;
  priority: number;
  attempts: number;
  lastError: string | null;
  enqueuedAt: string;
  lead?: {
    id: string;
    name: string;
    company: string | null;
    email: string;
    pipelineStage: string;
    intentScore: number;
  };
}

interface QueueStatus {
  pending: number;
  processing: number;
  done: number;
  failed: number;
  autoProcess: boolean;
  recent: QueueItem[];
}

export function QueueControl() {
  const router = useRouter();
  const [status, setStatus] = useState<QueueStatus | null>(null);
  const [processing, setProcessing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/queue");
      if (res.ok) setStatus(await res.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const toggleAutoProcess = async () => {
    const res = await fetch("/api/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle" }),
    });
    if (res.ok) {
      const data = await res.json();
      setStatus((prev) => prev ? { ...prev, autoProcess: data.autoProcess } : prev);
    }
  };

  const triggerProcess = async () => {
    setProcessing(true);
    try {
      await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "process" }),
      });
      await fetchStatus();
    } finally { setProcessing(false); }
  };

  const retryFailed = async () => {
    setProcessing(true);
    try {
      await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry" }),
      });
      // Trigger processing immediately after retry
      await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "process" }),
      });
      await fetchStatus();
    } finally { setProcessing(false); }
  };

  if (loading) return (
    <div className="p-4 text-center text-text-secondary text-sm">Loading queue...</div>
  );

  const total = (status?.pending || 0) + (status?.processing || 0);

  return (
    <div data-tour="queue-control" className="space-y-4">
      {/* Header: Toggle + Process Button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold">AI Processing Queue</h3>
          {total > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary-light">
              {total} waiting
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {(status?.failed || 0) > 0 && (
            <button
              onClick={retryFailed}
              disabled={processing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
                bg-red-500/15 text-red-400 hover:bg-red-500/25
                disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">replay</span>
              Retry {status?.failed} Failed
            </button>
          )}
          <button
            onClick={triggerProcess}
            disabled={processing || total === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all
              bg-primary/15 text-primary-light hover:bg-primary/25
              disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <span className={`material-symbols-outlined text-sm ${processing ? "animate-spin" : ""}`}>
              {processing ? "progress_activity" : "play_arrow"}
            </span>
            {processing ? "Processing..." : "Process Now"}
          </button>
        </div>
      </div>

      {/* Auto-process toggle */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container/50 border border-border-subtle/50">
        <div className="flex items-center gap-2">
          <span className={`material-symbols-outlined text-base ${status?.autoProcess ? "text-tertiary" : "text-text-secondary"}`}>
            {status?.autoProcess ? "bolt" : "bolt"}
          </span>
          <div>
            <p className="text-xs font-medium">Auto-Process</p>
            <p className={`text-[11px] ${status?.autoProcess ? "text-tertiary font-medium" : "text-text-secondary"}`}>
              {status?.autoProcess ? "ON — Leads processed instantly" : "OFF — Click Process Now to run"}
            </p>
          </div>
        </div>
        <button
          onClick={toggleAutoProcess}
          className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
            status?.autoProcess ? "bg-tertiary" : "bg-surface-container-highest"
          }`}
        >
          <span
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              status?.autoProcess ? "translate-x-[22px]" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: "Pending", value: status?.pending || 0, color: "text-amber-400", icon: "schedule" },
          { label: "Processing", value: status?.processing || 0, color: "text-primary-light", icon: "sync" },
          { label: "Done", value: status?.done || 0, color: "text-emerald-400", icon: "check_circle" },
          { label: "Failed", value: status?.failed || 0, color: "text-red-400", icon: "error" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center p-2 rounded-lg bg-surface-container/30">
            <span className={`material-symbols-outlined text-sm ${stat.color}`}>{stat.icon}</span>
            <span className="text-lg font-bold">{stat.value}</span>
            <span className="text-[10px] text-text-secondary">{stat.label}</span>
          </div>
        ))}
      </div>

      {/* Queue items */}
      {status?.recent && status.recent.length > 0 && (
        <div className="space-y-1.5">
          {status.recent.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors cursor-pointer"
              onClick={() => router.push(`/leads/${item.leadId}`)}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className={`material-symbols-outlined text-sm ${
                  item.status === "processing" ? "text-primary-light animate-pulse" :
                  item.status === "pending" ? "text-amber-400" :
                  item.status === "failed" ? "text-red-400" : "text-text-secondary"
                }`}>
                  {item.status === "processing" ? "sync" : item.status === "pending" ? "schedule" : item.status === "failed" ? "error" : "check_circle"}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{item.lead?.name || "Unknown"}</p>
                  <p className="text-[10px] text-text-secondary truncate">
                    {item.lead?.company || item.lead?.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {item.lead?.intentScore ? (
                  <span className={`text-xs font-bold ${
                    item.lead.intentScore >= 80 ? "text-emerald-400" :
                    item.lead.intentScore >= 50 ? "text-amber-400" : "text-text-secondary"
                  }`}>
                    {item.lead.intentScore}
                  </span>
                ) : null}
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                  item.status === "processing" ? "bg-primary/15 text-primary-light" :
                  item.status === "pending" ? "bg-amber-500/15 text-amber-400" :
                  item.status === "failed" ? "bg-red-500/15 text-red-400" :
                  "bg-emerald-500/15 text-emerald-400"
                }`}>
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
