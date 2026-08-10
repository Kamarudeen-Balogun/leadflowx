"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

// ─── Lead Message Inbox ───────────────────────────────────────────────────────
// Central view of every inbound lead reply for the org (EmailReply rows), with
// the AI sentiment/summary already computed at ingestion. Reps can read,
// categorize, hard-delete, and reply — the reply reuses the SAME per-lead
// endpoints the lead page uses (draft-reply + send-email), so the existing
// SEND_EMAIL credit rule for non-admins is unchanged and nothing new is charged.

interface InboxLead {
  id: string;
  name: string;
  email: string;
  company: string | null;
  pipelineStage: string;
}

interface InboxReply {
  id: string;
  leadId: string;
  fromEmail: string;
  fromName: string | null;
  subject: string | null;
  body: string;
  sentiment: string | null;
  summary: string | null;
  suggestedAction: string | null;
  urgency: string | null;
  category: string | null;
  readAt: string | null;
  createdAt: string;
  lead: InboxLead | null;
}

interface EmailAccountLite {
  id: string;
  email: string;
}

const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  lead: { label: "Lead", icon: "person" },
  question: { label: "Question", icon: "help" },
  follow_up: { label: "Follow up", icon: "schedule" },
  spam: { label: "Spam", icon: "block" },
  other: { label: "Other", icon: "chat" },
};
const CATEGORY_KEYS = ["lead", "question", "follow_up", "spam", "other"] as const;

const SENTIMENT_META: Record<string, { label: string; color: string }> = {
  positive: { label: "Positive", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  interested: { label: "Interested", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  asking_questions: { label: "Has questions", color: "text-blue-400 bg-blue-500/10 border-blue-500/30" },
  neutral: { label: "Neutral", color: "text-slate-400 bg-slate-500/10 border-slate-500/30" },
  busy: { label: "Busy", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  not_interested: { label: "Not interested", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" },
  negative: { label: "Negative", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" },
};
const SENTIMENT_KEYS = [
  "positive",
  "interested",
  "asking_questions",
  "neutral",
  "busy",
  "not_interested",
  "negative",
] as const;

function timeAgo(iso: string): string {
  const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Escape the rep's typed reply before wrapping it in <p> so a stray < or &
// can't produce broken markup in the outbound HTML email.
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function InboxManager() {
  const [items, setItems] = useState<InboxReply[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<EmailAccountLite[]>([]);

  // Filters (server-side via query params).
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error"; icon: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InboxReply | null>(null);

  // Reply composer
  const [replyTarget, setReplyTarget] = useState<InboxReply | null>(null);
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replyAccountId, setReplyAccountId] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);

  // Debounce the search box so we don't refetch on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (unreadOnly) params.set("unread", "1");
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      if (sentimentFilter !== "all") params.set("sentiment", sentimentFilter);
      if (debouncedSearch) params.set("q", debouncedSearch);
      const res = await fetch(`/api/inbox?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, categoryFilter, sentimentFilter, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  // Email accounts power the composer's "send from" picker.
  useEffect(() => {
    fetch("/api/email-accounts")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const list: EmailAccountLite[] = (Array.isArray(data) ? data : data.accounts ?? []).map(
          (a: { id: string; email: string }) => ({ id: a.id, email: a.email }),
        );
        setAccounts(list);
        if (list.length) setReplyAccountId((prev) => prev || list[0].id);
      })
      .catch(() => {});
  }, []);

  // Optimistically merge a PATCH result back into the list.
  const patchItem = useCallback(async (id: string, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/inbox/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...data.item } : it)));
      setUnreadCount((c) => {
        // Recompute unread from the merged item's readAt where relevant.
        if (patch.read === true) return Math.max(0, c - 1);
        if (patch.read === false) return c + 1;
        return c;
      });
    } else {
      setToast({ message: "Update failed", variant: "error", icon: "error" });
    }
  }, []);

  const markRead = useCallback(
    (it: InboxReply) => {
      if (!it.readAt) void patchItem(it.id, { read: true });
    },
    [patchItem],
  );

  const doDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const res = await fetch(`/api/inbox/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((it) => it.id !== id));
      if (!deleteTarget.readAt) setUnreadCount((c) => Math.max(0, c - 1));
      setToast({ message: "Message deleted", variant: "success", icon: "check_circle" });
    } else {
      setToast({ message: "Delete failed", variant: "error", icon: "error" });
    }
    setDeleteTarget(null);
  }, [deleteTarget]);

  // Open the composer for a reply; mark the source message read.
  const openReply = useCallback(
    (it: InboxReply) => {
      setReplyTarget(it);
      setReplySubject(it.subject ? (/^re:/i.test(it.subject) ? it.subject : `Re: ${it.subject}`) : "Re: your message");
      setReplyBody("");
      if (!replyAccountId && accounts.length) setReplyAccountId(accounts[0].id);
      markRead(it);
    },
    [accounts, replyAccountId, markRead],
  );

  // AI draft — reuses the per-lead draft-reply route (falls back to latest reply
  // server-side, but we pass the exact message the rep is looking at).
  const draftWithAI = useCallback(async () => {
    if (!replyTarget) return;
    setDrafting(true);
    try {
      const res = await fetch(`/api/leads/${replyTarget.leadId}/draft-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyTarget.body, subject: replyTarget.subject || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to draft reply");
      if (data.subject) setReplySubject(data.subject);
      if (data.body) setReplyBody(data.body);
      setToast({ message: "Reply drafted — review and send", variant: "success", icon: "auto_awesome" });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to draft reply", variant: "error", icon: "error" });
    } finally {
      setDrafting(false);
    }
  }, [replyTarget]);

  // Send — reuses the per-lead send-email route (org's connected account,
  // existing credit rule unchanged).
  const sendReply = useCallback(async () => {
    if (!replyTarget || !replyBody.trim()) return;
    if (!replyAccountId) {
      setToast({ message: "Add an email account under Templates & Connection first.", variant: "info", icon: "info" });
      return;
    }
    setSending(true);
    try {
      const htmlBody = `<p>${escapeHtml(replyBody).replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>`;
      const res = await fetch(`/api/leads/${replyTarget.leadId}/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: replySubject || "Re: your message",
          htmlBody,
          emailAccountId: replyAccountId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to send reply");
      setToast({ message: "Reply sent", variant: "success", icon: "send" });
      setReplyTarget(null);
      setReplyBody("");
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed to send reply", variant: "error", icon: "error" });
    } finally {
      setSending(false);
    }
  }, [replyTarget, replyBody, replySubject, replyAccountId]);

  const inputClass =
    "px-3 py-2 rounded-lg bg-surface-container/60 border border-border-subtle text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="space-y-4">
      {toast && (
        <Toast message={toast.message} variant={toast.variant} icon={toast.icon} onClose={() => setToast(null)} />
      )}

      {/* Filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary text-lg pointer-events-none">search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sender, subject, or message…"
            className={inputClass + " w-full !pl-9"}
          />
        </div>
        <button
          onClick={() => setUnreadOnly((v) => !v)}
          className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
            unreadOnly
              ? "bg-primary/15 border-primary/40 text-primary"
              : "bg-surface-container/60 border-border-subtle text-text-secondary hover:text-text-primary"
          }`}
        >
          Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
        </button>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass}>
          <option value="all">All categories</option>
          {CATEGORY_KEYS.map((k) => (
            <option key={k} value={k}>{CATEGORY_META[k].label}</option>
          ))}
        </select>
        <select value={sentimentFilter} onChange={(e) => setSentimentFilter(e.target.value)} className={inputClass}>
          <option value="all">All sentiment</option>
          {SENTIMENT_KEYS.map((k) => (
            <option key={k} value={k}>{SENTIMENT_META[k].label}</option>
          ))}
        </select>
      </div>

      {/* List */}
      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <span className="material-symbols-outlined text-3xl text-text-secondary animate-spin">progress_activity</span>
        </div>
      ) : items.length === 0 ? (
        <GlassCard className="!p-10 text-center">
          <span className="material-symbols-outlined text-4xl text-text-secondary/50">inbox</span>
          <p className="text-text-secondary mt-2">No messages match these filters.</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((it) => {
            const sent = it.sentiment ? SENTIMENT_META[it.sentiment] : null;
            const cat = it.category ? CATEGORY_META[it.category] : null;
            return (
              <GlassCard key={it.id} className={`!p-4 space-y-3 ${!it.readAt ? "border-l-2 border-l-primary" : ""}`}>
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {!it.readAt && <span className="w-2 h-2 rounded-full bg-primary shrink-0" title="Unread" />}
                      <h3 className="font-semibold text-text-primary truncate">{it.subject || "(no subject)"}</h3>
                      {sent && <span className={`text-xs px-2 py-0.5 rounded-full border ${sent.color}`}>{sent.label}</span>}
                      {cat && (
                        <span className="text-xs px-2 py-0.5 rounded-full border border-border-subtle text-text-secondary flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm">{cat.icon}</span>{cat.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {it.fromName ? `${it.fromName} · ` : ""}{it.fromEmail} · {timeAgo(it.createdAt)}
                    </p>
                  </div>
                  {it.lead && (
                    <Link href={`/leads/${it.lead.id}`} className="text-xs text-primary hover:underline flex items-center gap-1 shrink-0">
                      <span className="material-symbols-outlined text-sm">open_in_new</span>
                      {it.lead.name || "View lead"}
                    </Link>
                  )}
                </div>

                {it.summary && (
                  <p className="text-xs text-text-secondary italic">
                    <span className="material-symbols-outlined text-sm align-middle mr-1 text-primary/70">auto_awesome</span>
                    {it.summary}
                  </p>
                )}

                <p className="text-sm text-text-secondary whitespace-pre-wrap break-words line-clamp-4">{it.body}</p>

                <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-border-subtle/60">
                  <Button size="sm" onClick={() => openReply(it)}>
                    <span className="material-symbols-outlined text-sm">reply</span>Reply
                  </Button>
                  <select
                    value={it.category || ""}
                    onChange={(e) => patchItem(it.id, { category: e.target.value || null })}
                    className="text-xs px-2 py-1.5 rounded-lg bg-surface-container/60 border border-border-subtle text-text-primary focus:outline-none"
                  >
                    <option value="">Categorize…</option>
                    {CATEGORY_KEYS.map((k) => (
                      <option key={k} value={k}>{CATEGORY_META[k].label}</option>
                    ))}
                  </select>
                  <Button size="sm" variant="secondary" onClick={() => patchItem(it.id, { read: !it.readAt })}>
                    <span className="material-symbols-outlined text-sm">{it.readAt ? "mark_email_unread" : "mark_email_read"}</span>
                    {it.readAt ? "Mark unread" : "Mark read"}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setDeleteTarget(it)}>
                    <span className="material-symbols-outlined text-sm">delete</span>Delete
                  </Button>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Reply composer */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => !sending && setReplyTarget(null)}>
          <GlassCard className="!p-6 w-full max-w-lg space-y-4" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <div>
              <h3 className="text-lg font-bold text-text-primary">Reply to {replyTarget.fromName || replyTarget.fromEmail}</h3>
              <p className="text-xs text-text-secondary mt-0.5">Sent via your connected email account.</p>
            </div>

            {/* Original message for context */}
            <div className="rounded-lg bg-surface-container/40 border border-border-subtle p-3 max-h-32 overflow-y-auto">
              <p className="text-xs text-text-secondary whitespace-pre-wrap break-words">{replyTarget.body}</p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <input
                value={replySubject}
                onChange={(e) => setReplySubject(e.target.value)}
                placeholder="Subject"
                className={inputClass + " w-full"}
              />
              <select value={replyAccountId} onChange={(e) => setReplyAccountId(e.target.value)} className={inputClass + " w-full"}>
                {accounts.length === 0 && <option value="">No email account — add one first</option>}
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.email}</option>
                ))}
              </select>
              <textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                rows={7}
                placeholder="Write your reply…"
                className={inputClass + " w-full resize-y"}
                autoFocus
              />
            </div>

            <div className="flex justify-between gap-2">
              <Button variant="secondary" onClick={draftWithAI} disabled={drafting || sending}>
                <span className={`material-symbols-outlined text-sm ${drafting ? "animate-spin" : ""}`}>{drafting ? "progress_activity" : "auto_awesome"}</span>
                {drafting ? "Drafting…" : "Draft with AI"}
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setReplyTarget(null)} disabled={sending}>Cancel</Button>
                <Button onClick={sendReply} disabled={sending || !replyBody.trim() || !replyAccountId}>
                  {sending ? "Sending…" : "Send reply"}
                </Button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <ConfirmModal
          isOpen
          title="Delete message?"
          message={`This permanently deletes the reply from ${deleteTarget.fromName || deleteTarget.fromEmail}. This cannot be undone.`}
          confirmLabel="Delete"
          variant="danger"
          onConfirm={doDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
