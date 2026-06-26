"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { QueueControl } from "@/components/ui/QueueControl";

interface Lead {
  id: string;
  name: string;
  email: string;
  phone?: string;
  title?: string;
  company?: string;
  location?: string;
  linkedin?: string;
  source: string;
  pipelineStage: string;
  intentScore: number;
  aiContextSummary?: string;
  aiSignals: any[];
  aiProcessing: boolean;
  lastActive?: string;
  createdAt: string;
}

const chartData = [
  { day: "Jun 1", pipeline: 30, actions: 20 },
  { day: "Jun 3", pipeline: 45, actions: 35 },
  { day: "Jun 5", pipeline: 38, actions: 42 },
  { day: "Jun 7", pipeline: 55, actions: 38 },
  { day: "Jun 9", pipeline: 48, actions: 50 },
  { day: "Jun 11", pipeline: 62, actions: 45 },
  { day: "Jun 13", pipeline: 58, actions: 55 },
  { day: "Jun 15", pipeline: 70, actions: 48 },
  { day: "Jun 17", pipeline: 65, actions: 60 },
  { day: "Jun 19", pipeline: 78, actions: 52 },
  { day: "Jun 21", pipeline: 72, actions: 65 },
  { day: "Jun 23", pipeline: 85, actions: 58 },
  { day: "Jun 25", pipeline: 80, actions: 70 },
];

function formatSource(source: string): string {
  return source.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatStage(stage: string): string {
  return stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getStageColor(stage: string): "green" | "blue" | "purple" | "gray" {
  switch (stage) {
    case "READY_FOR_HUMAN":
      return "green";
    case "HIGH_INTENT":
      return "blue";
    case "AI_QUALIFYING":
      return "purple";
    default:
      return "gray";
  }
}

function InteractiveChart() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const w = 800, h = 220;
  const xStep = w / (chartData.length - 1);

  const toY = (val: number) => h - 10 - val * 2.5;
  const toX = (i: number) => i * xStep;

  const pipelinePath = chartData.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.pipeline)}`).join(" ");
  const actionsPath = chartData.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.actions)}`).join(" ");
  const pipelineArea = `${pipelinePath} L${w},${h - 10} L0,${h - 10} Z`;
  const actionsArea = `${actionsPath} L${w},${h - 10} L0,${h - 10} Z`;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-56"
        preserveAspectRatio="none"
        onMouseLeave={() => setHoveredIndex(null)}
      >
        <defs>
          <linearGradient id="blueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="purpleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Grid */}
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1="0" y1={i * 50 + 10} x2={w} y2={i * 50 + 10} stroke="#1E293B" strokeWidth="1" />
        ))}
        {/* Areas */}
        <path d={pipelineArea} fill="url(#blueGrad)" />
        <path d={actionsArea} fill="url(#purpleGrad)" />
        {/* Lines */}
        <path d={pipelinePath} fill="none" stroke="#3B82F6" strokeWidth="2.5" style={{ filter: "drop-shadow(0 0 4px rgba(59,130,246,0.4))" }} />
        <path d={actionsPath} fill="none" stroke="#8B5CF6" strokeWidth="2" style={{ filter: "drop-shadow(0 0 4px rgba(139,92,246,0.4))" }} />
        {/* Data points */}
        {chartData.map((d, i) => (
          <g key={`p${i}`}>
            <circle cx={toX(i)} cy={toY(d.pipeline)} r={hoveredIndex === i ? 5 : 3} fill="#3B82F6"
              style={{ filter: "drop-shadow(0 0 3px rgba(59,130,246,0.6))", transition: "r 0.15s" }} />
            <circle cx={toX(i)} cy={toY(d.actions)} r={hoveredIndex === i ? 5 : 3} fill="#8B5CF6"
              style={{ filter: "drop-shadow(0 0 3px rgba(139,92,246,0.6))", transition: "r 0.15s" }} />
          </g>
        ))}
        {/* Hover zones */}
        {chartData.map((_, i) => (
          <rect
            key={`h${i}`}
            x={toX(i) - xStep / 2}
            y={0}
            width={xStep}
            height={h}
            fill="transparent"
            onMouseEnter={() => setHoveredIndex(i)}
            className="cursor-crosshair"
          />
        ))}
        {/* Hover line */}
        {hoveredIndex !== null && (
          <line x1={toX(hoveredIndex)} y1={0} x2={toX(hoveredIndex)} y2={h - 10}
            stroke="rgba(255,255,255,0.15)" strokeWidth="1" strokeDasharray="4 4" />
        )}
      </svg>
      {/* Tooltip */}
      {hoveredIndex !== null && (
        <div
          className="absolute pointer-events-none glass-overlay px-3 py-2 text-xs z-10 animate-scale-in"
          style={{
            left: `${(hoveredIndex / (chartData.length - 1)) * 100}%`,
            top: "8px",
            transform: "translateX(-50%)",
          }}
        >
          <p className="font-semibold mb-1">{chartData[hoveredIndex].day}</p>
          <div className="flex items-center gap-1.5 text-primary-light">
            <span className="w-2 h-0.5 bg-primary rounded-full inline-block" />
            Pipeline: <strong>${chartData[hoveredIndex].pipeline}k</strong>
          </div>
          <div className="flex items-center gap-1.5 text-secondary-light">
            <span className="w-2 h-0.5 bg-secondary rounded-full inline-block" />
            AI Actions: <strong>{chartData[hoveredIndex].actions}</strong>
          </div>
        </div>
      )}
      {/* X-axis labels */}
      <div className="flex justify-between text-label-sm text-text-secondary px-1 mt-1">
        {chartData.filter((_, i) => i % 2 === 0).map((d) => (
          <span key={d.day}>{d.day}</span>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLeads() {
      try {
        const res = await fetch("/api/leads");
        if (res.ok) {
          const data = await res.json();
          setLeads(data);
        }
      } catch (err) {
        console.error("Failed to fetch leads:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchLeads();
  }, []);

  const activeLeads = leads.length;
  const enrichedCount = leads.filter((l) => l.aiContextSummary).length;
  const enrichmentRate = activeLeads > 0 ? Math.round((enrichedCount / activeLeads) * 100) : 0;
  const highIntent = leads.filter((l) => l.intentScore >= 80).length;

  const kpis = [
    {
      label: "Active Leads",
      value: activeLeads.toLocaleString(),
      trend: "+12%",
      icon: "group",
      iconBg: "bg-primary/15 text-primary-light",
      aiGlow: false,
    },
    {
      label: "AI Enrichment Rate",
      value: `${enrichmentRate}%`,
      trend: "+3.2%",
      icon: "auto_awesome",
      iconBg: "bg-secondary/15 text-secondary-light",
      aiGlow: true,
    },
    {
      label: "High-Intent Prospects",
      value: highIntent.toLocaleString(),
      trend: "+8",
      icon: "trending_up",
      iconBg: "bg-tertiary/15 text-tertiary-light",
      aiGlow: false,
    },
  ];

  const recentLeads = leads.slice(0, 10);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-text-secondary text-sm">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Command Dashboard</h1>
          <p className="text-text-secondary text-sm mt-1">Autonomous lead intelligence overview</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
          LIVE
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {kpis.map((kpi) => (
          <GlassCard key={kpi.label} className={`${kpi.aiGlow ? "glow-border" : ""} hover:border-primary/20 transition-all duration-200`}>
            <div className="flex items-start justify-between">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${kpi.iconBg}`}>
                <span className="material-symbols-outlined text-xl">{kpi.icon}</span>
              </div>
              <span className="text-xs font-semibold text-tertiary flex items-center gap-0.5">
                <span className="material-symbols-outlined text-sm">trending_up</span>
                {kpi.trend}
              </span>
            </div>
            <p className="text-text-secondary text-xs uppercase tracking-wider font-semibold mt-4">{kpi.label}</p>
            <p className="text-metric font-bold tracking-tight mt-1">{kpi.value}</p>
            {kpi.label === "High-Intent Prospects" && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-text-secondary mb-1">
                  <span>Target: 50</span>
                  <span>{Math.round((highIntent / 50) * 100)}%</span>
                </div>
                <div className="h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-tertiary to-tertiary-light rounded-full transition-all duration-700"
                    style={{ width: `${Math.min((highIntent / 50) * 100, 100)}%` }} />
                </div>
              </div>
            )}
          </GlassCard>
        ))}
      </div>

      {/* AI Processing Queue */}
      <GlassCard>
        <QueueControl />
      </GlassCard>

      {leads.length === 0 && (
        <GlassCard className="flex flex-col items-center justify-center py-16 text-center">
          <span className="material-symbols-outlined text-6xl text-text-secondary mb-4">inbox</span>
          <p className="text-headline-md font-semibold">No leads yet</p>
          <p className="text-text-secondary text-sm mt-2">Send leads via webhook or Make.com to see them here</p>
        </GlassCard>
      )}

      {leads.length > 0 && (
        <>
        {/* Interactive Pipeline Chart */}
        <GlassCard>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-headline-md font-semibold">Pipeline Value & AI Actions</h2>
              <p className="text-text-secondary text-xs mt-0.5">Hover to inspect — Last 30 days</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-primary rounded-full" />
                <span className="text-text-secondary">Pipeline Value</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-secondary rounded-full" />
                <span className="text-text-secondary">AI Actions</span>
              </div>
            </div>
          </div>
          <InteractiveChart />
        </GlassCard>

        {/* Recent Actions Table */}
        <GlassCard>
          <h2 className="text-headline-md font-semibold mb-4">Recent Autonomous Actions</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border-subtle">
                  {["Lead Name", "Company", "Source", "Pipeline Stage", "Intent Score"].map((h) => (
                    <th key={h} className="text-left py-3 px-2 text-xs uppercase tracking-wider text-text-secondary font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentLeads.map((lead) => (
                  <tr key={lead.id} className="border-b border-border-subtle/50 hover:bg-surface-container-high/30 transition-colors">
                    <td className="py-3 px-2">
                      <Link href={`/leads/${lead.id}`} className="flex items-center gap-3 hover:text-primary transition-colors group">
                        <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-xs font-semibold group-hover:bg-primary/15 group-hover:text-primary-light transition-colors">
                          {lead.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                        </div>
                        <span className="font-medium">{lead.name}</span>
                      </Link>
                    </td>
                    <td className="py-3 px-2 text-text-secondary">{lead.company || "—"}</td>
                    <td className="py-3 px-2"><StatusBadge label={formatSource(lead.source)} color="purple" /></td>
                    <td className="py-3 px-2"><StatusBadge label={formatStage(lead.pipelineStage)} color={getStageColor(lead.pipelineStage)} /></td>
                    <td className="py-3 px-2">
                      <span className={`font-semibold ${lead.intentScore >= 80 ? "text-tertiary-light" : lead.intentScore >= 50 ? "text-primary-light" : "text-text-secondary"}`}>
                        {lead.intentScore}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
        </>
      )}
    </div>
  );
}
