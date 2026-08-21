"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { QueueControl } from "@/components/ui/QueueControl";
import { useCachedFetch } from "@/hooks/useCachedFetch";
import { CLIENT_CACHE_KEYS } from "@/lib/client-cache";

interface AgentConfig {
  agentType: string;
  enabled: boolean;
  lastRunAt: string | null;
  runCount: number;
}

interface RunResult {
  agent: string;
  processed: number;
  results: Array<{ 
    leadId: string; 
    name: string; 
    status?: string; 
    score?: number; 
    confidence?: number; 
    error?: string;
    suggestions?: Array<{ type: string; title: string; description: string; priority: string }>;
    completionRates?: Record<string, string>;
  }>;
}

const agentMeta: Record<string, { name: string; icon: string; description: string; bgIcon: string }> = {
  WEB_SCRAPER: {
    name: "Web Scraper Agent",
    icon: "travel_explore",
    description: "Enriches leads by analyzing their profile, company context, and buying signals. Processes leads in AI Qualifying stage.",
    bgIcon: "travel_explore",
  },
  INTENT_SCORER: {
    name: "Intent Scorer",
    icon: "psychology",
    description: "Scores enriched leads from 0-100 based on context and signals. Moves high-intent leads (80+) forward in the pipeline.",
    bgIcon: "analytics",
  },
  OUTREACH_DRAFTER: {
    name: "Outreach Drafter",
    icon: "edit_note",
    description: "Generates personalized outreach emails for high-intent leads using AI. Drafts are stored for human review before sending.",
    bgIcon: "mail",
  },
};

export default function AgentsPage() {
  // Agent configs come from the shared stale-while-revalidate cache: returning to
  // this page paints the last-known configs instantly and refreshes them silently
  // in the background, instead of flashing a full-page spinner on every visit.
  const {
    data: configsData,
    loading,
    refresh: refreshConfigs,
    mutate: mutateConfigs,
  } = useCachedFetch<AgentConfig[]>(CLIENT_CACHE_KEYS.AGENT_CONFIGS, "/api/agents/config", {
    ttl: 60000,
    select: (raw) => (Array.isArray(raw) ? raw : []),
  });
  const configs = configsData ?? [];
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [lastResults, setLastResults] = useState<Record<string, RunResult>>({});
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);

  // "Powered by" chip: reflects the org's current AI setup (own provider / platform
  // / not set up) with a link into the AI Engine page. Best-effort, non-blocking.
  const [aiChip, setAiChip] = useState<{ label: string; icon: string } | null>(null);
  // One-time nudge pointing at the AI Engine chip, shown to orgs that haven't
  // connected their own AI provider yet. Dismissal is remembered per browser.
  const [showByoTip, setShowByoTip] = useState(false);
  const dismissByoTip = () => {
    setShowByoTip(false);
    try { localStorage.setItem("byo-ai-tip-dismissed", "1"); } catch { /* ignore */ }
  };
  useEffect(() => {
    const labels: Record<string, string> = {
      openai: "OpenAI",
      anthropic: "Anthropic",
      google: "Google Gemini",
      cohere: "Cohere",
      mistral: "Mistral",
      "azure-openai": "Azure OpenAI",
      custom: "Custom AI",
    };
    fetch("/api/agents/ai-providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const active = Array.isArray(d.providers) ? d.providers.find((p: { isActive?: boolean }) => p.isActive) : null;
        if (active) setAiChip({ label: `Powered by ${labels[active.provider] ?? "your AI"}`, icon: "bolt" });
        else if (d.platformConfigured) setAiChip({ label: "AI: Platform", icon: "auto_awesome" });
        else setAiChip({ label: "Set up AI", icon: "add_circle" });
        // Nudge users who haven't connected their own provider yet.
        if (!active) {
          try {
            if (localStorage.getItem("byo-ai-tip-dismissed") !== "1") setShowByoTip(true);
          } catch { /* ignore */ }
        }
      })
      .catch(() => {});
  }, []);

  const handleToggle = async (agentType: string, enabled: boolean) => {
    await fetch("/api/agents/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentType, enabled }),
    });

    mutateConfigs(
      configs.map((c) => (c.agentType === agentType ? { ...c, enabled } : c))
    );

    setToast({
      message: `${agentMeta[agentType].name} ${enabled ? "activated" : "paused"}`,
      icon: enabled ? "play_circle" : "pause_circle",
      variant: enabled ? "ai" : "info",
    });

    if (enabled) {
      handleRun(agentType);
    }
  };

  const handleRun = async (agentType: string) => {
    setRunning((prev) => ({ ...prev, [agentType]: true }));

    try {
      const res = await fetch("/api/agents/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentType }),
      });

      const result: RunResult = await res.json();
      setLastResults((prev) => ({ ...prev, [agentType]: result }));

      if (res.ok) {
        setToast({
          message: `${agentMeta[agentType].name}: ${result.processed} lead${result.processed !== 1 ? "s" : ""} processed`,
          icon: "check_circle",
          variant: "success",
        });
        refreshConfigs();
      } else {
        setToast({
          message: `Error: ${(result as any).error || "Agent run failed"}`,
          icon: "error",
          variant: "info",
        });
      }
    } catch (err: any) {
      setToast({ message: `Error: ${err.message}`, icon: "error", variant: "info" });
    } finally {
      setRunning((prev) => ({ ...prev, [agentType]: false }));
    }
  };

  const getConfig = (agentType: string) => configs.find((c) => c.agentType === agentType);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center min-h-[50vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">autorenew</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto animate-fade-in px-3 sm:px-0 pb-20 sm:pb-0">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      <div className="mb-4 sm:mb-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-headline-xl font-bold tracking-tight">AI Agent Workflows</h1>
            <p className="text-text-secondary text-xs sm:text-sm mt-0.5 sm:mt-1">Manage and monitor autonomous lead processing agents</p>
          </div>
          <div className="relative shrink-0">
            <Link
              href="/agents/engine"
              onClick={dismissByoTip}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 sm:px-3 py-1.5 rounded-full bg-secondary/15 text-secondary-light border border-secondary/30 hover:bg-secondary/25 transition-colors"
              title="Configure your AI provider"
            >
              <span className="material-symbols-outlined text-sm">{aiChip?.icon ?? "bolt"}</span>
              <span>{aiChip?.label ?? "AI Engine"}</span>
            </Link>

            {showByoTip && (
              <div className="absolute right-0 top-full mt-2 z-30 w-64 animate-fade-in">
                <div className="absolute -top-1.5 right-6 w-3 h-3 bg-surface-container-high border-l border-t border-secondary/30 rotate-45" />
                <div className="relative rounded-xl bg-surface-container-high border border-secondary/30 shadow-xl p-3">
                  <button
                    onClick={dismissByoTip}
                    aria-label="Dismiss"
                    className="absolute top-2 right-2 text-text-secondary hover:text-text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                  <div className="flex items-center gap-1.5 mb-1 pr-5">
                    <span className="material-symbols-outlined text-secondary-light text-base">key</span>
                    <p className="text-xs font-semibold text-text-primary">Bring your own AI</p>
                  </div>
                  <p className="text-[11px] leading-relaxed text-text-secondary mb-2">
                    Prefer your own OpenAI, Anthropic, or Gemini key? Connect it here for full control over the model your agents use.
                  </p>
                  <Link
                    href="/agents/engine"
                    onClick={dismissByoTip}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary-light hover:underline"
                  >
                    Open AI Engine
                    <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* System Health */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4 mb-4 sm:mb-8">
        <GlassCard className="flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-4 p-3 sm:p-5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-tertiary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-tertiary text-lg sm:text-xl">health_and_safety</span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[10px] sm:text-xs text-text-secondary uppercase tracking-wider font-semibold">Health</p>
            <p className="text-lg sm:text-2xl font-bold">Active</p>
          </div>
        </GlassCard>
        <GlassCard className="flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-4 p-3 sm:p-5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-secondary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-secondary-light text-lg sm:text-xl">task_alt</span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[10px] sm:text-xs text-text-secondary uppercase tracking-wider font-semibold">Runs</p>
            <p className="text-lg sm:text-2xl font-bold">{(configs || []).reduce((sum, c) => sum + c.runCount, 0)}</p>
          </div>
        </GlassCard>
      </div>

      {/* Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Object.entries(agentMeta).map(([agentType, meta]) => {
          const config = getConfig(agentType);
          const enabled = config?.enabled ?? false;
          const isRunning = running[agentType];
          const result = lastResults[agentType];

          return (
            <GlassCard key={agentType} className={`relative overflow-hidden ${!enabled ? "opacity-70" : ""}`}>
              <span className="material-symbols-outlined absolute -right-4 -bottom-4 text-[120px] text-surface-container-high/50 pointer-events-none select-none">
                {meta.bgIcon}
              </span>

              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${enabled ? "bg-secondary/15 text-secondary-light" : "bg-surface-container-highest text-text-secondary"}`}>
                      <span className={`material-symbols-outlined text-xl ${isRunning ? "animate-spin-slow" : ""}`}>
                        {isRunning ? "autorenew" : meta.icon}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-base font-semibold">{meta.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`w-2 h-2 rounded-full ${enabled ? "bg-tertiary shadow-[0_0_8px_rgba(16,185,129,0.6)]" : "bg-text-secondary"}`} />
                        <span className="text-xs text-text-secondary">{enabled ? "Active" : "Paused"}</span>
                      </div>
                    </div>
                  </div>
                  <Toggle enabled={enabled} onChange={(val) => handleToggle(agentType, val)} />
                </div>

                <p className="text-sm text-text-secondary leading-relaxed mb-4">{meta.description}</p>

                {config && (
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-surface-container/50 rounded-lg p-2.5">
                      <p className="text-xs text-text-secondary">Total Runs</p>
                      <p className="text-lg font-bold">{config.runCount}</p>
                    </div>
                    <div className="bg-surface-container/50 rounded-lg p-2.5">
                      <p className="text-xs text-text-secondary">Last Run</p>
                      <p className="text-sm font-medium mt-0.5">
                        {config.lastRunAt ? formatTimeAgo(config.lastRunAt) : "Never"}
                      </p>
                    </div>
                  </div>
                )}

                {result && result.results && (
                  <div className="bg-surface-container/50 rounded-lg p-3 mb-4 border-l-2 border-secondary/40">
                    <p className="text-xs font-semibold text-secondary-light mb-1">
                      Last run: {result.processed || 0} processed
                    </p>
                    {(result.results || []).slice(0, 3).map((r, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-0.5">
                        <span className="text-text-secondary truncate">{r.name}</span>
                        <span className={`font-semibold ${r.error ? "text-red-400" : r.score ? "text-tertiary" : r.confidence ? "text-secondary-light" : "text-tertiary"}`}>
                          {r.error ? "Failed" : r.score ? `${r.score}/100` : r.confidence ? `${r.confidence}%` : "Done"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Website Builder Agent Suggestions */}
                {agentType === "WEBSITE_BUILDER" && result && result.results && result.results[0]?.suggestions && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-secondary-light">Optimization Suggestions</p>
                    {result.results[0].suggestions.map((s: any, i: number) => (
                      <div key={i} className={`text-xs p-2 rounded-lg ${
                        s.priority === "high" ? "bg-red-500/10 border border-red-500/20" :
                        s.priority === "medium" ? "bg-amber-500/10 border border-amber-500/20" :
                        s.priority === "low" ? "bg-blue-500/10 border border-blue-500/20" :
                        "bg-surface-container border border-border-subtle"
                      }`}>
                        <p className="font-semibold text-text-primary mb-0.5">{s.title}</p>
                        <p className="text-text-secondary">{s.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Website Builder Completion Rates */}
                {agentType === "WEBSITE_BUILDER" && result && result.results && result.results[0]?.completionRates && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {Object.entries(result.results[0].completionRates).map(([field, rate]) => (
                      <div key={field} className="bg-surface-container/50 rounded-lg p-2 text-center">
                        <p className="text-[10px] text-text-secondary uppercase tracking-wider capitalize">{field}</p>
                        <p className="text-sm font-bold text-text-primary">{rate}%</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 justify-center"
                    onClick={() => handleRun(agentType)}
                    disabled={!enabled || isRunning}
                  >
                    <span className={`material-symbols-outlined text-base ${isRunning ? "animate-spin" : ""}`}>
                      {isRunning ? "autorenew" : "play_arrow"}
                    </span>
                    {isRunning ? "Running..." : "Run Now"}
                  </Button>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* AI Processing Queue */}
      <div className="mt-8">
        <GlassCard>
          <QueueControl />
        </GlassCard>
      </div>
    </div>
  );
}

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
