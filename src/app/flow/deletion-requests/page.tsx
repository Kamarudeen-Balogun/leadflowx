"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

// ─── Admin: Account Deletion Requests ─────────────────────────────────────────
// Platform-admin review queue for self-service account-deletion requests.
// Admin-only: verifies role via /api/settings and redirects non-admins. Data
// comes from /api/flow/deletion-requests (admin-gated server-side). Approving is
// IRREVERSIBLE — it purges the user's account + all data (Postgres + auth) — so
// it's gated behind a danger confirm. Rejecting can carry an optional note that
// is emailed to the requester.

interface BlockingWorkspace {
  id: string;
  name: string;
  memberCount: number;
}

interface DeletionRequest {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  homeOrgId: string | null;
  reason: string | null;
  status: string;
  blockers: { blocked?: boolean; workspaces?: BlockingWorkspace[] } | null;
  requestedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  adminNote: string | null;
}

const STATUSES = ["pending", "purging", "approved", "rejected", "cancelled", "failed"] as const;
const STATUS_META: Record<string, { label: string; color: string }> = {
  pending: { label: "Pending", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  purging: { label: "Purging…", color: "text-sky-400 bg-sky-500/10 border-sky-500/30" },
  approved: { label: "Approved", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  rejected: { label: "Rejected", color: "text-slate-400 bg-slate-500/10 border-slate-500/30" },
  cancelled: { label: "Cancelled", color: "text-slate-400 bg-slate-500/10 border-slate-500/30" },
  failed: { label: "Failed", color: "text-error bg-error/10 border-error/30" },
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

export default function AdminDeletionRequestsPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [items, setItems] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error" } | null>(null);

  // Approve confirm modal + purge progress (large accounts run in bursts)
  const [approveTarget, setApproveTarget] = useState<DeletionRequest | null>(null);
  const [approving, setApproving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null); // row currently purging
  const [purgeBursts, setPurgeBursts] = useState(0); // completed continue-bursts

  // Reject modal (optional note)
  const [rejectTarget, setRejectTarget] = useState<DeletionRequest | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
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
      const res = await fetch(`/api/flow/deletion-requests?status=${encodeURIComponent(statusFilter)}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (authorized) load();
  }, [authorized, load]);

  // Runs an approve to completion. The purge is resumable and time-budgeted: a
  // large account returns { inProgress: true } after each ~45s burst, so we
  // re-POST until it reports a terminal result. Each burst takes ~45s, so the
  // calls are naturally spaced well under the route's rate limit.
  const runApprove = useCallback(
    async (target: DeletionRequest) => {
      setApproving(true);
      setBusyId(target.id);
      setPurgeBursts(0);
      try {
        const MAX_BURSTS = 30; // safety cap — ~30 × ~45s covers a very large account
        for (let i = 0; i < MAX_BURSTS; i++) {
          const res = await fetch(`/api/flow/deletion-requests/${target.id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "approve" }),
          });
          const data = await res.json().catch(() => ({}));

          if (!res.ok) {
            if (res.status === 409 && data.blocked) {
              throw new Error(
                `Blocked: user is the sole owner of ${
                  data.workspaces?.map((w: BlockingWorkspace) => w.name).join(", ") || "a shared workspace"
                }. They must transfer ownership first.`,
              );
            }
            throw new Error(data.detail || data.error || "Approve failed");
          }

          if (data.inProgress) {
            // Large account: this burst committed real progress but more remains.
            setPurgeBursts((n) => n + 1);
            setToast({ message: "Deleting account — this can take a moment…", variant: "info" });
            continue;
          }

          // Terminal success.
          setToast({
            message: data.alreadyGone
              ? "Account was already removed — request closed."
              : "Account deleted and user notified.",
            variant: "success",
          });
          setApproveTarget(null);
          load();
          return;
        }

        // Exhausted the burst cap without finishing — the request stays Purging
        // (all progress committed); the admin can Resume to continue.
        setApproveTarget(null);
        throw new Error("Still deleting after many rounds — left as Purging. Click Resume to continue.");
      } catch (err) {
        setToast({ message: err instanceof Error ? err.message : "Approve failed", variant: "error" });
        load(); // surface the purging/failed row for a follow-up
      } finally {
        setApproving(false);
        setBusyId(null);
      }
    },
    [load],
  );

  const doApprove = useCallback(() => {
    if (approveTarget) runApprove(approveTarget);
  }, [approveTarget, runApprove]);

  const doReject = useCallback(async () => {
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      const res = await fetch(`/api/flow/deletion-requests/${rejectTarget.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", note: rejectNote.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Reject failed");
      setToast({ message: "Request rejected — user notified.", variant: "success" });
      setRejectTarget(null);
      setRejectNote("");
      load();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Reject failed", variant: "error" });
    } finally {
      setRejecting(false);
    }
  }, [rejectTarget, rejectNote, load]);

  if (authorized === null || (authorized && loading && items.length === 0)) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin">progress_activity</span>
      </div>
    );
  }
  if (!authorized) return null;

  const pendingCount = items.filter((it) => it.status === "pending").length;

  const inputClass =
    "w-full px-3 py-2 rounded-lg bg-surface-container/60 border border-border-subtle text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          icon={toast.variant === "error" ? "error" : "check_circle"}
          onClose={() => setToast(null)}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Account Deletion Requests</h1>
          <p className="text-sm text-text-secondary">
            {statusFilter === "pending"
              ? `${pendingCount} awaiting review`
              : `${items.length} ${STATUS_META[statusFilter]?.label.toLowerCase() ?? statusFilter}`}
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputClass + " !w-auto"}
        >
          <option value="pending">Pending</option>
          <option value="purging">Purging</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="failed">Failed</option>
          <option value="all">All</option>
        </select>
      </div>

      {items.length === 0 ? (
        <GlassCard className="!p-10 text-center">
          <span className="material-symbols-outlined text-4xl text-text-secondary/50">inbox</span>
          <p className="text-text-secondary mt-2">No requests match this filter.</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((it) => {
            const workspaces = it.blockers?.workspaces ?? [];
            return (
              <GlassCard key={it.id} className="!p-4 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-text-primary break-all">{it.email}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_META[it.status]?.color || STATUS_META.pending.color}`}>
                        {STATUS_META[it.status]?.label || it.status}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {it.name ? `${it.name} · ` : ""}requested {timeAgo(it.requestedAt)}
                    </p>
                  </div>

                  {it.status === "pending" && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => { setRejectTarget(it); setRejectNote(""); }}>
                        Reject
                      </Button>
                      <button
                        onClick={() => setApproveTarget(it)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-error hover:bg-error/90 text-white transition-colors active:scale-[0.96]"
                      >
                        <span className="material-symbols-outlined text-sm">delete_forever</span>
                        Approve &amp; delete
                      </button>
                    </div>
                  )}

                  {it.status === "purging" && (
                    <button
                      onClick={() => runApprove(it)}
                      disabled={busyId === it.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-600/90 text-white transition-colors active:scale-[0.96] disabled:opacity-60"
                    >
                      <span className={`material-symbols-outlined text-sm ${busyId === it.id ? "animate-spin" : ""}`}>
                        {busyId === it.id ? "progress_activity" : "play_arrow"}
                      </span>
                      {busyId === it.id ? "Resuming…" : "Resume deletion"}
                    </button>
                  )}
                </div>

                {it.reason && (
                  <div className="rounded-lg bg-surface-container/40 border border-border-subtle p-3">
                    <p className="text-xs text-text-secondary/70 uppercase tracking-wide mb-1">Reason given</p>
                    <p className="text-sm text-text-secondary whitespace-pre-wrap break-words">{it.reason}</p>
                  </div>
                )}

                {workspaces.length > 0 && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3">
                    <p className="text-xs text-amber-400 flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">warning</span>
                      Sole owner of shared workspace(s) at request time — approval will re-check and block if still true:
                    </p>
                    <p className="text-xs text-text-secondary mt-1">
                      {workspaces.map((w) => `${w.name} (${w.memberCount} members)`).join(", ")}
                    </p>
                  </div>
                )}

                {(it.status === "rejected" || it.status === "approved" || it.status === "failed") && (it.adminNote || it.reviewedAt) && (
                  <div className="text-xs text-text-secondary pt-1 border-t border-border-subtle/60">
                    {it.reviewedAt && <span>Reviewed {timeAgo(it.reviewedAt)}</span>}
                    {it.adminNote && <p className="mt-1 whitespace-pre-wrap break-words">Note: {it.adminNote}</p>}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Approve confirm (irreversible) */}
      <ConfirmModal
        isOpen={!!approveTarget}
        title="Permanently delete this account?"
        message={
          approveTarget
            ? `This erases ${approveTarget.email}'s account and ALL of their data (workspace, leads, campaigns, records) from the database and auth — permanently, with no undo. The user will be emailed that their account was deleted.${
                approving && purgeBursts > 0
                  ? ` — Still deleting (round ${purgeBursts + 1}); please keep this tab open.`
                  : ""
              }`
            : ""
        }
        confirmLabel="Delete account"
        cancelLabel="Cancel"
        variant="danger"
        loading={approving}
        onConfirm={doApprove}
        onCancel={() => !approving && setApproveTarget(null)}
      />

      {/* Reject modal (optional note) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => !rejecting && setRejectTarget(null)}
        >
          <GlassCard className="!p-6 w-full max-w-lg space-y-4" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <div>
              <h3 className="text-lg font-bold text-text-primary">Reject deletion request</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                {rejectTarget.email} — the account is left untouched. Your note (optional) is emailed to them.
              </p>
            </div>
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              rows={4}
              placeholder="Optional note to the user (e.g. why it was declined)…"
              className={inputClass + " resize-y"}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRejectTarget(null)} disabled={rejecting}>Cancel</Button>
              <Button onClick={doReject} loading={rejecting}>Reject request</Button>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
