"use client";

import { useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";

interface AgentData {
  name: string;
  description: string;
  icon: string;
  active: boolean;
  bgIcon: string;
  throughput?: string;
  throughputPct?: number;
  lastResult?: { title: string; detail: string };
}

const agents: AgentData[] = [
  {
    name: "Web Scraper Agent",
    description: "Enriches leads via Modal. Scrapes company websites, LinkedIn profiles, and tech stack data.",
    icon: "travel_explore",
    active: true,
    bgIcon: "travel_explore",
    throughput: "45/min",
    throughputPct: 75,
  },
  {
    name: "Intent Scorer",
    description: "Runs on Claude 3.5 Sonnet. Analyzes enriched profiles to calculate dynamic intent scores.",
    icon: "psychology",
    active: true,
    bgIcon: "analytics",
    throughput: "32/min",
    throughputPct: 60,
    lastResult: {
      title: "Acme Corp — Signal detected",
      detail: "High Intent — Recent PR mentions expansion",
    },
  },
  {
    name: "Outreach Drafter",
    description: "Generates hyper-personalized initial contact emails based on enriched lead context.",
    icon: "edit_note",
    active: false,
    bgIcon: "mail",
  },
];

function AgentCard({ agent }: { agent: AgentData }) {
  const [enabled, setEnabled] = useState(agent.active);

  return (
    <GlassCard className={`relative overflow-hidden ${!enabled ? "opacity-70" : ""}`}>
      {/* Background decorative icon */}
      <span className="material-symbols-outlined absolute -right-4 -bottom-4 text-[120px] text-surface-container-high/50 pointer-events-none select-none">
        {agent.bgIcon}
      </span>

      <div className="relative">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              enabled ? "bg-secondary/15 text-secondary-light" : "bg-surface-container-highest text-text-secondary"
            }`}>
              <span className="material-symbols-outlined text-xl">{agent.icon}</span>
            </div>
            <div>
              <h3 className="text-base font-semibold">{agent.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    enabled
                      ? "bg-tertiary shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                      : "bg-text-secondary"
                  }`}
                />
                <span className="text-xs text-text-secondary">
                  {enabled ? "Active" : "Paused"}
                </span>
              </div>
            </div>
          </div>
          <Toggle enabled={enabled} onChange={setEnabled} />
        </div>

        <p className="text-sm text-text-secondary leading-relaxed mb-4">
          {agent.description}
        </p>

        {enabled && agent.throughput && (
          <div className="mb-4">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-text-secondary">Throughput</span>
              <span className="font-semibold text-secondary-light">{agent.throughput}</span>
            </div>
            <div className="h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-secondary to-primary rounded-full transition-all"
                style={{ width: `${agent.throughputPct}%` }}
              />
            </div>
          </div>
        )}

        {enabled && agent.lastResult && (
          <div className="bg-surface-container/50 rounded-lg p-3 mb-4 border-l-2 border-secondary/40">
            <p className="text-xs font-semibold text-secondary-light">{agent.lastResult.title}</p>
            <p className="text-xs text-text-secondary mt-0.5">{agent.lastResult.detail}</p>
          </div>
        )}

        {!enabled && (
          <div className="bg-surface-container/30 rounded-lg p-3 mb-4 text-center">
            <p className="text-xs text-text-secondary">Awaiting user configuration</p>
          </div>
        )}

        <Button variant="secondary" size="sm" className="w-full justify-center">
          <span className="material-symbols-outlined text-base">edit</span>
          Edit Logic
        </Button>
      </div>
    </GlassCard>
  );
}

export default function AgentsPage() {
  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-headline-xl font-bold tracking-tight">AI Agent Workflows</h1>
        <p className="text-text-secondary text-sm mt-1">
          Manage and monitor autonomous lead generation systems
        </p>
      </div>

      {/* System Health */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-tertiary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-tertiary">health_and_safety</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">System Health</p>
            <p className="text-2xl font-bold">99.8% <span className="text-sm font-normal text-text-secondary">Uptime</span></p>
          </div>
        </GlassCard>
        <GlassCard className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-secondary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-secondary-light">task_alt</span>
          </div>
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Active Tasks</p>
            <p className="text-2xl font-bold">142 <span className="text-sm font-normal text-text-secondary">Ops/min</span></p>
          </div>
        </GlassCard>
      </div>

      {/* Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {agents.map((agent) => (
          <AgentCard key={agent.name} agent={agent} />
        ))}
      </div>
    </div>
  );
}
