"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";

// ─── Admin Feedback Dashboard ────────────────────────────────────────────────
// Platform-admin view of in-app Contact Support submissions. Admin-only: verifies
// role via /api/settings and redirects non-admins. Data comes from /api/feedback
// (admin-gated server-side). Admins can filter by category/status, manage status
// and reminders, and send a styled reply email back to the submitter.

interface FeedbackItem {
  id: string;
  userId: string | null;
  organizationId: string | null;
  name: string | null;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  remindAt: string | null;
  adminNotes: string | null;
  repliedAt: string | null;
  createdAt: string;
}

const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  question: { label: "Question", icon: "help" },
  bug: { label: "Bug", icon: "bug_report" },
  feature: { label: "Feature request", icon: "lightbulb" },
  billing: { label: "Billing", icon: "credit_card" },
  feedback: { label: "Feedback", icon: "reviews" },
  other: { label: "Other", icon: "chat" },
};

const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
const STATUS_META: Record<string, { label: string; color: string }> = {
  open: { label: "Open", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  in_progress: { label: "In progress", color: "text-blue-400 bg-blue-500/10 border-blue-500/30" },
  resolved: { label: "Resolved", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  closed: { label: "Closed", color: "text-slate-400 bg-slate-500/10 border-slate-500/30" },
};

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const secs = Math.floor((Date.now() - then) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function AdminFeedbackPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  // Snapshot of "now" for reminder-due comparison. Set once on mount so the
  // render stays pure (no Date.now() during render).
  const [nowTs, setNowTs] = useState(0);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error" } | null>(null);

  // Reply modal
  const [replyTarget, setReplyTarget] = useState<FeedbackItem | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    setNowTs(Date.now());
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { isPlatformAdmin?: boolean }) => {
        if (d.isPlatformAdmin) setAuthorized(true);
        else {
          setAuthorized(false);
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        setAuthorized(false);
        router.replace("/dashboard");
      });
  }, [router]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await fetch(`/api/feedback?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter]);

  useEffect(() => {
    if (authorized) load();
  }, [authorized, load]);

  const patchItem = useCallback(async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/feedback/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...data.item } : it)));
    } else {
      setToast({ message: "Update failed", variant: "error" });
    }
  }, []);

  const sendReply = useCallback(async () => {
    if (!replyTarget || !replyBody.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/feedback/${replyTarget.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: replyBody }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to send reply");
      }
      const data = await res.json();
      setItems((prev) => prev.map((it) => (it.id === replyTarget.id ? { ...it, ...data.item } : it)));
      setReplyTarget(null);
      setReplyBody("");
      setToast({ message: "Reply sent", variant: "success" });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to send reply", variant: "error" });
    } finally {
      setSendingReply(false);
    }
  }, [replyTarget, replyBody]);

  if (authorized === null || (authorized && loading && items.length === 0)) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin">progress_activity</span>
      </div>
    );
  }
  if (!authorized) return null;

  // Group by category for display.
  const grouped = items.reduce<Record<string, FeedbackItem[]>>((acc, it) => {
    (acc[it.category] ||= []).push(it);
    return acc;
  }, {});
  const groupKeys = Object.keys(grouped).sort();

  const openCount = items.filter((it) => it.status === "open").length;
  const dueReminders = items.filter((it) => it.remindAt && nowTs > 0 && new Date(it.remindAt).getTime() <= nowTs).length;

  const inputClass =
    "w-full px-3 py-2 rounded-lg bg-surface-container/60 border border-border-subtle text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {toast && <Toast message={toast.message} variant={toast.variant} icon={toast.variant === "error" ? "error" : "check_circle"} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Feedback &amp; Support</h1>
          <p className="text-sm text-text-secondary">
            {items.length} submission{items.length !== 1 ? "s" : ""} · {openCount} open
            {dueReminders > 0 && <span className="text-amber-400"> · {dueReminders} reminder{dueReminders !== 1 ? "s" : ""} due</span>}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass + " !w-auto"}>
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_META).map(([key, m]) => (
              <option key={key} value={key}>{m.label}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass + " !w-auto"}>
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_META[s].label}</option>
            ))}
          </select>
        </div>
      </div>

      {items.length === 0 ? (
        <GlassCard className="!p-10 text-center">
          <span className="material-symbols-outlined text-4xl text-text-secondary/50">inbox</span>
          <p className="text-text-secondary mt-2">No feedback matches these filters.</p>
        </GlassCard>
      ) : (
        groupKeys.map((cat) => {
          const meta = CATEGORY_META[cat] || CATEGORY_META.other;
          return (
            <div key={cat} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary/70 text-lg">{meta.icon}</span>
                <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wide">{meta.label}</h2>
                <span className="text-xs text-text-secondary">({grouped[cat].length})</span>
              </div>
              {grouped[cat].map((it) => (
                <GlassCard key={it.id} className="!p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-text-primary">{it.subject}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_META[it.status]?.color || STATUS_META.open.color}`}>
                          {STATUS_META[it.status]?.label || it.status}
                        </span>
                        {it.repliedAt && (
                          <span className="text-xs text-emerald-400 flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">reply</span>replied
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary mt-0.5">
                        {it.name ? `${it.name} · ` : ""}{it.email} · {timeAgo(it.createdAt)}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-text-secondary whitespace-pre-wrap break-words">{it.message}</p>

                  <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-border-subtle/60">
                    <select
                      value={it.status}
                      onChange={(e) => patchItem(it.id, { status: e.target.value })}
                      className="text-xs px-2 py-1.5 rounded-lg bg-surface-container/60 border border-border-subtle text-text-primary focus:outline-none"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{STATUS_META[s].label}</option>
                      ))}
                    </select>

                    <label className="text-xs text-text-secondary flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">alarm</span>
                      <input
                        type="date"
                        value={it.remindAt ? it.remindAt.slice(0, 10) : ""}
                        onChange={(e) => patchItem(it.id, { remindAt: e.target.value || null })}
                        className="text-xs px-2 py-1 rounded-lg bg-surface-container/60 border border-border-subtle text-text-primary focus:outline-none"
                      />
                    </label>

                    <Button size="sm" variant="secondary" onClick={() => { setReplyTarget(it); setReplyBody(""); }}>
                      <span className="material-symbols-outlined text-sm">reply</span>
                      {it.repliedAt ? "Reply again" : "Reply"}
                    </Button>
                  </div>
                </GlassCard>
              ))}
            </div>
          );
        })
      )}

      {/* Reply modal */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => !sendingReply && setReplyTarget(null)}>
          <GlassCard className="!p-6 w-full max-w-lg space-y-4" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <div>
              <h3 className="text-lg font-bold text-text-primary">Reply to {replyTarget.name || replyTarget.email}</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Re: {replyTarget.subject} — a styled email is sent from the support address.
              </p>
            </div>

            <div className="rounded-lg bg-surface-container/40 border border-border-subtle p-3 max-h-32 overflow-y-auto">
              <p className="text-xs text-text-secondary whitespace-pre-wrap break-words">{replyTarget.message}</p>
            </div>

            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              rows={6}
              placeholder="Write your reply…"
              className={inputClass + " resize-y"}
              autoFocus
            />

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReplyTarget(null)} disabled={sendingReply}>Cancel</Button>
              <Button onClick={sendReply} disabled={sendingReply || !replyBody.trim()}>
                {sendingReply ? "Sending…" : "Send reply"}
              </Button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
