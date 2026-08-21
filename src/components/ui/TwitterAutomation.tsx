"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "./GlassCard";
import { Button } from "./Button";
import { Toast } from "./Toast";

// ── Types ────────────────────────────────────────────────────────────────────

interface TwitterAccount {
  id: string;
  username: string | null;
  displayName: string | null;
  isActive: boolean;
  connectedAt: string;
}

interface TwitterStatus {
  connected: boolean;
  account: TwitterAccount | null;
}

interface MonitorConfig {
  enabled: boolean;
  searchQueries: string[];
  trackMentions: boolean;
  maxResultsPerQuery: number;
}

type ToastState = { message: string; icon: string; variant: "success" | "info" | "ai" } | null;

const TW_BLUE = "#1DA1F2";

// ── Component ────────────────────────────────────────────────────────────────

export function TwitterAutomation() {
  const [status, setStatus] = useState<TwitterStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState>(null);

  // Import state
  const [importing, setImporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchImporting, setSearchImporting] = useState(false);

  // Direct-message state
  const [dmHandle, setDmHandle] = useState("");
  const [dmMessage, setDmMessage] = useState("");
  const [sendingDm, setSendingDm] = useState(false);

  // Automated monitoring state
  const [monitor, setMonitor] = useState<MonitorConfig | null>(null);
  const [queryDraft, setQueryDraft] = useState("");
  const [savingMonitor, setSavingMonitor] = useState(false);
  const [runningMonitor, setRunningMonitor] = useState(false);

  const showToast = (message: string, icon: string, variant: "success" | "info" | "ai" = "success") => {
    setToast({ message, icon, variant });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/twitter/status");
      const data = await res.json();
      const isConnected = !!data.connected;
      setStatus({ connected: isConnected, account: data.account ?? null });
      // Monitoring config only matters once an account is connected.
      if (isConnected) {
        try {
          const cfgRes = await fetch("/api/twitter/monitor/config");
          if (cfgRes.ok) {
            const cfg = await cfgRes.json();
            setMonitor(cfg.config ?? null);
          }
        } catch {
          /* non-fatal — the monitoring card just won't render */
        }
      }
    } catch {
      setStatus({ connected: false, account: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const connected = status?.connected;

  const handleImportFollowers = async () => {
    setImporting(true);
    try {
      const res = await fetch("/api/twitter/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ importFollowers: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      showToast(
        data.imported > 0
          ? `Imported ${data.imported} new lead${data.imported === 1 ? "" : "s"} from ${data.total} followers`
          : `No new leads — all ${data.total} followers already exist`,
        "group_add",
        "success"
      );
    } catch (err: any) {
      showToast(err.message || "Failed to import followers", "error", "ai");
    } finally {
      setImporting(false);
    }
  };

  const handleSearchImport = async () => {
    if (!searchQuery.trim()) return;
    setSearchImporting(true);
    try {
      const res = await fetch("/api/twitter/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ searchQuery: searchQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search import failed");
      showToast(
        data.imported > 0
          ? `Imported ${data.imported} lead${data.imported === 1 ? "" : "s"} from tweets matching "${searchQuery.trim()}"`
          : `No new leads found for "${searchQuery.trim()}"`,
        "person_search",
        "success"
      );
      setSearchQuery("");
    } catch (err: any) {
      showToast(err.message || "Failed to import from search", "error", "ai");
    } finally {
      setSearchImporting(false);
    }
  };

  const handleSendDm = async () => {
    if (!dmHandle.trim() || !dmMessage.trim()) return;
    setSendingDm(true);
    try {
      const res = await fetch("/api/twitter/direct-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: dmHandle.trim(), message: dmMessage.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      showToast(`Direct message sent to ${dmHandle.trim().replace(/^@/, "@")}`, "send", "success");
      setDmMessage("");
    } catch (err: any) {
      showToast(err.message || "Failed to send direct message", "error", "ai");
    } finally {
      setSendingDm(false);
    }
  };

  // ── Automated monitoring ────────────────────────────────────────────────────

  const patchMonitor = (patch: Partial<MonitorConfig>) =>
    setMonitor((m) => (m ? { ...m, ...patch } : m));

  const addQuery = () => {
    const q = queryDraft.trim();
    if (!q || !monitor) return;
    if (monitor.searchQueries.includes(q)) {
      setQueryDraft("");
      return;
    }
    if (monitor.searchQueries.length >= 20) {
      showToast("You can track up to 20 queries", "info", "info");
      return;
    }
    patchMonitor({ searchQueries: [...monitor.searchQueries, q] });
    setQueryDraft("");
  };

  const removeQuery = (q: string) =>
    monitor && patchMonitor({ searchQueries: monitor.searchQueries.filter((x) => x !== q) });

  const saveMonitor = async () => {
    if (!monitor) return;
    setSavingMonitor(true);
    try {
      const res = await fetch("/api/twitter/monitor/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(monitor),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setMonitor(data.config ?? monitor);
      showToast("Monitoring settings saved", "save", "success");
    } catch (err: any) {
      showToast(err.message || "Failed to save settings", "error", "ai");
    } finally {
      setSavingMonitor(false);
    }
  };

  const runMonitorNow = async () => {
    setRunningMonitor(true);
    try {
      const res = await fetch("/api/twitter/monitor/config", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Nothing to run");
      showToast(
        data.processed > 0
          ? `Monitor run complete — processed ${data.processed} tweet${data.processed === 1 ? "" : "s"}`
          : "Monitor ran — no new tweets matched",
        "bolt",
        "success"
      );
    } catch (err: any) {
      showToast(err.message || "Failed to run monitor", "error", "ai");
    } finally {
      setRunningMonitor(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">autorenew</span>
      </div>
    );
  }

  // Not connected → prompt to connect on the Connected Accounts page.
  if (!connected) {
    return (
      <>
        {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
        <GlassCard className="text-center py-12">
          <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ backgroundColor: `${TW_BLUE}1a` }}>
            <span className="material-symbols-outlined text-3xl" style={{ color: TW_BLUE }}>public</span>
          </div>
          <h3 className="text-lg font-semibold mb-2">Connect X / Twitter</h3>
          <p className="text-text-secondary mb-2 max-w-md mx-auto text-sm">
            Connect your X (Twitter) account to import followers as leads, capture prospects from
            searches, send direct messages, and run automated monitoring.
          </p>
          <p className="text-xs text-text-secondary/80 mb-5 max-w-md mx-auto">
            These actions call X API endpoints that require a paid X API plan.
          </p>
          <a href="/connected-accounts">
            <Button>
              <span className="material-symbols-outlined text-base">hub</span>
              Go to Connected Accounts
            </Button>
          </a>
        </GlassCard>
      </>
    );
  }

  const handle = status?.account?.username ? `@${status.account.username.replace(/^@/, "")}` : "your account";

  return (
    <div className="space-y-4 sm:space-y-6">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Connection status */}
      <GlassCard className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${TW_BLUE}1a` }}>
            <span className="material-symbols-outlined" style={{ color: TW_BLUE }}>public</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">{status?.account?.displayName || "X / Twitter"}</h3>
              <span className="inline-flex items-center gap-1 text-xs bg-tertiary/15 text-tertiary px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-tertiary" /> Connected
              </span>
            </div>
            <p className="text-xs text-text-secondary">{handle}</p>
          </div>
        </div>
        <a href="/connected-accounts" className="text-xs text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-sm">settings</span>
          <span className="hidden sm:inline">Manage</span>
        </a>
      </GlassCard>

      {/* Paid-tier notice — every action below calls X API endpoints (follower
          lists, recent search, mentions, DMs) that X's Free API tier blocks. Say
          so upfront so an access error isn't a mystery. */}
      <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3">
        <span className="material-symbols-outlined text-warning text-lg shrink-0">info</span>
        <p className="text-xs text-text-secondary leading-relaxed">
          <span className="font-medium text-text-primary">These features need a paid X (Twitter) API plan.</span>{" "}
          Importing followers, capturing from search, sending DMs, and automated monitoring all use X
          endpoints that the free API tier blocks — those actions will fail with an access error until
          your X app is on a paid plan with the matching permissions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Import followers */}
        <GlassCard>
          <div className="flex items-start gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-secondary/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-secondary-light">group_add</span>
            </div>
            <div>
              <h3 className="font-semibold">Import Followers</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Pull your most recent followers into your pipeline as new leads.
              </p>
            </div>
          </div>
          <Button onClick={handleImportFollowers} disabled={importing} className="w-full">
            {importing ? (
              <><span className="material-symbols-outlined text-base animate-spin">progress_activity</span> Importing…</>
            ) : (
              <><span className="material-symbols-outlined text-base">download</span> Import Followers</>
            )}
          </Button>
        </GlassCard>

        {/* Import by search */}
        <GlassCard>
          <div className="flex items-start gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-secondary/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-secondary-light">person_search</span>
            </div>
            <div>
              <h3 className="font-semibold">Capture from Search</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Turn people tweeting about your keywords into leads.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSearchImport(); }}
              placeholder="#SaaS OR &quot;looking for a CRM&quot;"
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary/50"
            />
            <Button onClick={handleSearchImport} disabled={searchImporting || !searchQuery.trim()} className="w-full">
              {searchImporting ? (
                <><span className="material-symbols-outlined text-base animate-spin">progress_activity</span> Searching…</>
              ) : (
                <><span className="material-symbols-outlined text-base">search</span> Capture Leads</>
              )}
            </Button>
          </div>
        </GlassCard>
      </div>

      {/* Send direct message */}
      <GlassCard>
        <div className="flex items-start gap-3 mb-4">
          <div className="w-9 h-9 rounded-lg bg-secondary/15 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-secondary-light">chat</span>
          </div>
          <div>
            <h3 className="font-semibold">Send Direct Message</h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Reach out to a prospect one-to-one. For automated DMs, add a
              &ldquo;Send Twitter DM&rdquo; step in a workflow.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={dmHandle}
            onChange={(e) => setDmHandle(e.target.value)}
            placeholder="@username"
            className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary/50"
          />
          <textarea
            value={dmMessage}
            onChange={(e) => setDmMessage(e.target.value)}
            placeholder="Hi! I saw your post about…"
            rows={3}
            className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary/50 resize-none"
          />
          <div className="flex justify-end">
            <Button onClick={handleSendDm} disabled={sendingDm || !dmHandle.trim() || !dmMessage.trim()}>
              {sendingDm ? (
                <><span className="material-symbols-outlined text-base animate-spin">progress_activity</span> Sending…</>
              ) : (
                <><span className="material-symbols-outlined text-base">send</span> Send Message</>
              )}
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* Automated monitoring */}
      {monitor && (
        <GlassCard>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-secondary/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-secondary-light">radar</span>
              </div>
              <div>
                <h3 className="font-semibold">Automated Monitoring</h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Every 15 minutes we scan X for your keywords and mentions, adding new people as leads.
                </p>
              </div>
            </div>
            {/* Enable toggle */}
            <button
              role="switch"
              aria-checked={monitor.enabled}
              onClick={() => patchMonitor({ enabled: !monitor.enabled })}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${monitor.enabled ? "bg-tertiary" : "bg-surface-container-highest"}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${monitor.enabled ? "translate-x-5" : ""}`} />
            </button>
          </div>

          {/* Search queries */}
          <label className="block text-xs font-medium text-text-secondary mb-1.5">Search terms to monitor</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={queryDraft}
              onChange={(e) => setQueryDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addQuery(); } }}
              placeholder='e.g. #SaaS OR "need a CRM"'
              className="flex-1 px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary/50"
            />
            <Button variant="secondary" onClick={addQuery} disabled={!queryDraft.trim()}>
              <span className="material-symbols-outlined text-base">add</span>
            </Button>
          </div>
          {monitor.searchQueries.length > 0 ? (
            <div className="flex flex-wrap gap-2 mb-4">
              {monitor.searchQueries.map((q) => (
                <span key={q} className="inline-flex items-center gap-1 text-xs bg-surface-container px-2 py-1 rounded-full">
                  {q}
                  <button onClick={() => removeQuery(q)} className="text-text-secondary hover:text-error transition-colors">
                    <span className="material-symbols-outlined text-sm leading-none">close</span>
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-secondary mb-4">No search terms yet — add one above.</p>
          )}

          {/* Track mentions + max results */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 mb-5">
            <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={monitor.trackMentions}
                onChange={(e) => patchMonitor({ trackMentions: e.target.checked })}
                className="w-4 h-4 rounded border-border-subtle accent-secondary"
              />
              Track @-mentions of my account
            </label>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-text-secondary">Max per term</span>
              <select
                value={monitor.maxResultsPerQuery}
                onChange={(e) => patchMonitor({ maxResultsPerQuery: Number(e.target.value) })}
                className="px-2 py-1 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary/50"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-border-subtle">
            <Button variant="secondary" onClick={runMonitorNow} disabled={runningMonitor}>
              {runningMonitor ? (
                <><span className="material-symbols-outlined text-base animate-spin">progress_activity</span> Running…</>
              ) : (
                <><span className="material-symbols-outlined text-base">bolt</span> Run now</>
              )}
            </Button>
            <Button onClick={saveMonitor} disabled={savingMonitor}>
              {savingMonitor ? (
                <><span className="material-symbols-outlined text-base animate-spin">progress_activity</span> Saving…</>
              ) : (
                <><span className="material-symbols-outlined text-base">save</span> Save settings</>
              )}
            </Button>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
