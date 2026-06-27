"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ShimmerStat } from "@/components/ui/ShimmerCard";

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

function formatSource(source: string): string {
  return source.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatStage(stage: string): string {
  return stage.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getStageColor(stage: string): "green" | "blue" | "purple" | "gray" {
  switch (stage) {
    case "READY_FOR_HUMAN": return "green";
    case "HIGH_INTENT": return "blue";
    case "AI_QUALIFYING": return "purple";
    default: return "gray";
  }
}

// Build chart data from real leads — group by day
function buildChartData(leads: Lead[]) {
  const now = new Date();
  const days: { day: string; leads: number; enriched: number }[] = [];

  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const dayLeads = leads.filter((l) => {
      const created = new Date(l.createdAt);
      return created >= dayStart && created < dayEnd;
    });

    days.push({
      day: label,
      leads: dayLeads.length,
      enriched: dayLeads.filter((l) => l.aiContextSummary).length,
    });
  }

  return days;
}

function InteractiveChart({ leads }: { leads: Lead[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartData = buildChartData(leads);

  const w = 800, h = 220;
  const xStep = w / Math.max(chartData.length - 1, 1);
  const maxVal = Math.max(...chartData.map((d) => Math.max(d.leads, d.enriched)), 1);

  const toY = (val: number) => h - 10 - (val / maxVal) * (h - 30);
  const toX = (i: number) => i * xStep;

  const leadsPath = chartData.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.leads)}`).join(" ");
  const enrichedPath = chartData.map((d, i) => `${i === 0 ? "M" : "L"}${toX(i)},${toY(d.enriched)}`).join(" ");
  const leadsArea = `${leadsPath} L${w},${h - 10} L0,${h - 10} Z`;
  const enrichedArea = `${enrichedPath} L${w},${h - 10} L0,${h - 10} Z`;

  const totalLeads = chartData.reduce((s, d) => s + d.leads, 0);
  const totalEnriched = chartData.reduce((s, d) => s + d.enriched, 0);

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
          <line key={i} x1="0" y1={i * 50 + 10} x2={w} y2={i * 50 + 10} stroke="var(--color-border-subtle)" strokeWidth="1" />
        ))}
        {/* Areas */}
        <path d={leadsArea} fill="url(#blueGrad)" />
        <path d={enrichedArea} fill="url(#purpleGrad)" />
        {/* Lines */}
        <path d={leadsPath} fill="none" stroke="#3B82F6" strokeWidth="2.5" style={{ filter: "drop-shadow(0 0 4px rgba(59,130,246,0.4))" }} />
        <path d={enrichedPath} fill="none" stroke="#8B5CF6" strokeWidth="2" style={{ filter: "drop-shadow(0 0 4px rgba(139,92,246,0.4))" }} />
        {/* Data points */}
        {chartData.map((d, i) => (
          <g key={`p${i}`}>
            <circle cx={toX(i)} cy={toY(d.leads)} r={hoveredIndex === i ? 5 : 3} fill="#3B82F6"
              style={{ filter: "drop-shadow(0 0 3px rgba(59,130,246,0.6))", transition: "r 0.15s" }} />
            <circle cx={toX(i)} cy={toY(d.enriched)} r={hoveredIndex === i ? 5 : 3} fill="#8B5CF6"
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
            left: `${(hoveredIndex / Math.max(chartData.length - 1, 1)) * 100}%`,
            top: "8px",
            transform: "translateX(-50%)",
          }}
        >
          <p className="font-semibold mb-1">{chartData[hoveredIndex].day}</p>
          <div className="flex items-center gap-1.5 text-primary-light">
            <span className="w-2 h-0.5 bg-primary rounded-full inline-block" />
            Leads: <strong>{chartData[hoveredIndex].leads}</strong>
          </div>
          <div className="flex items-center gap-1.5 text-secondary-light">
            <span className="w-2 h-0.5 bg-secondary rounded-full inline-block" />
            Enriched: <strong>{chartData[hoveredIndex].enriched}</strong>
          </div>
        </div>
      )}
      {/* X-axis labels */}
      <div className="flex justify-between text-label-sm text-text-secondary px-1 mt-1">
        {chartData.filter((_, i) => i % 2 === 0).map((d) => (
          <span key={d.day}>{d.day}</span>
        ))}
      </div>
      {/* Summary */}
      <div className="flex gap-6 mt-3 pt-3 border-t border-border-subtle text-xs text-text-secondary">
        <span>Last 14 days: <strong className="text-text-primary">{totalLeads}</strong> leads</span>
        <span>Enriched: <strong className="text-text-primary">{totalEnriched}</strong></span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [targets, setTargets] = useState({
    highIntentTarget: 10,
    enrichmentRateTarget: 80,
  });

  useEffect(() => {
    async function fetchData() {
      try {
        const [leadsRes, settingsRes] = await Promise.all([
          fetch("/api/leads"),
          fetch("/api/settings"),
        ]);

        if (leadsRes.ok) {
          const leadsData = await leadsRes.json();
          setLeads(leadsData);
        }

        if (settingsRes.ok) {
          const settingsData = await settingsRes.json();
          setTargets({
            highIntentTarget: parseInt(settingsData.highIntentTarget) || 10,
            enrichmentRateTarget: parseInt(settingsData.enrichmentRateTarget) || 80,
          });
        }
      } catch (err) {
        console.error("Failed to fetch dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const activeLeads = leads.length;
  const enrichedCount = leads.filter((l) => l.aiContextSummary).length;
  const enrichmentRate = activeLeads > 0 ? Math.round((enrichedCount / activeLeads) * 100) : 0;
  const highIntent = leads.filter((l) => l.intentScore >= 80).length;
  const aiQualifying = leads.filter((l) => l.pipelineStage === "AI_QUALIFYING").length;
  const inbound = leads.filter((l) => l.pipelineStage === "INBOUND").length;

  // Calculate trends (compare last 7 days vs previous 7 days)
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const recentLeads = leads.filter((l) => new Date(l.createdAt) >= sevenDaysAgo);
  const previousLeads = leads.filter((l) => {
    const created = new Date(l.createdAt);
    return created >= fourteenDaysAgo && created < sevenDaysAgo;
  });

  const leadTrend = previousLeads.length > 0
    ? Math.round(((recentLeads.length - previousLeads.length) / previousLeads.length) * 100)
    : 0;

  const recentEnriched = recentLeads.filter((l) => l.aiContextSummary).length;
  const previousEnriched = previousLeads.filter((l) => l.aiContextSummary).length;
  const enrichmentTrend = previousEnriched > 0
    ? Math.round(((recentEnriched - previousEnriched) / previousEnriched) * 100)
    : (recentEnriched > 0 ? 100 : 0);

  const recentHighIntent = recentLeads.filter((l) => l.intentScore >= 80).length;
  const previousHighIntent = previousLeads.filter((l) => l.intentScore >= 80).length;
  const highIntentTrend = previousHighIntent > 0
    ? Math.round(((recentHighIntent - previousHighIntent) / previousHighIntent) * 100)
    : (recentHighIntent > 0 ? 100 : 0);

  const kpis = [
    {
      label: "Total Leads",
      value: activeLeads.toLocaleString(),
      sub: `${inbound} inbound · ${aiQualifying} processing`,
      trend: leadTrend,
      icon: "group",
      iconBg: "bg-primary/15 text-primary-light",
      aiGlow: false,
    },
    {
      label: "AI Enrichment Rate",
      value: `${enrichmentRate}%`,
      sub: `${enrichedCount} of ${activeLeads} leads enriched`,
      trend: enrichmentTrend,
      icon: "auto_awesome",
      iconBg: "bg-secondary/15 text-secondary-light",
      aiGlow: true,
    },
    {
      label: "High-Intent Prospects",
      value: highIntent.toLocaleString(),
      sub: highIntent > 0 ? "Ready for outreach" : "No high-intent leads yet",
      trend: highIntentTrend,
      icon: "trending_up",
      iconBg: "bg-tertiary/15 text-tertiary-light",
      aiGlow: false,
      target: targets.highIntentTarget,
      progress: Math.min((highIntent / targets.highIntentTarget) * 100, 100),
    },
  ];

  const tableLeads = leads.slice(0, 10);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-headline-xl font-bold tracking-tight">Command Dashboard</h1>
            <p className="text-text-secondary text-sm mt-1">Autonomous lead intelligence overview</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <ShimmerStat />
          <ShimmerStat />
          <ShimmerStat />
        </div>
        <GlassCard>
          <div className="h-64 flex items-center justify-center">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6 pb-16 sm:pb-0 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg sm:text-headline-xl font-bold tracking-tight">Command Dashboard</h1>
          <p className="text-text-secondary text-xs sm:text-sm mt-0.5 sm:mt-1">Autonomous lead intelligence overview</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
          LIVE
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
        {kpis.map((kpi) => (
          <GlassCard key={kpi.label} className={`${kpi.aiGlow ? "glow-border" : ""} hover:border-primary/20 transition-all duration-200 p-3 sm:p-5`}>
            <div className="flex items-start justify-between">
              <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center ${kpi.iconBg}`}>
                <span className="material-symbols-outlined text-lg sm:text-xl">{kpi.icon}</span>
              </div>
              {kpi.trend !== undefined && (
                <span className={`text-[10px] sm:text-xs font-semibold flex items-center gap-0.5 ${kpi.trend >= 0 ? 'text-tertiary' : 'text-red-400'}`}>
                  <span className="material-symbols-outlined text-xs sm:text-sm">{kpi.trend >= 0 ? 'trending_up' : 'trending_down'}</span>
                  {Math.abs(kpi.trend)}%
                </span>
              )}
            </div>
            <p className="text-text-secondary text-[10px] sm:text-xs uppercase tracking-wider font-semibold mt-2 sm:mt-4">{kpi.label}</p>
            <p className="text-xl sm:text-metric font-bold tracking-tight mt-0.5 sm:mt-1">{kpi.value}</p>
            <p className="text-[10px] sm:text-xs text-text-secondary mt-1 sm:mt-2">{kpi.sub}</p>
            {kpi.target && (
              <div className="mt-2 sm:mt-3">
                <div className="flex justify-between text-[10px] sm:text-xs text-text-secondary mb-1">
                  <span>Target: {kpi.target}</span>
                  <span>{Math.round(kpi.progress)}%</span>
                </div>
                <div className="h-1 sm:h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-tertiary to-tertiary-light rounded-full transition-all duration-700"
                    style={{ width: `${kpi.progress}%` }}
                  />
                </div>
              </div>
            )}
          </GlassCard>
        ))}
      </div>

      {leads.length === 0 && (
        <GlassCard className="flex flex-col items-center justify-center py-16 text-center">
          <span className="material-symbols-outlined text-6xl text-text-secondary mb-4">inbox</span>
          <p className="text-headline-md font-semibold">No leads yet</p>
          <p className="text-text-secondary text-sm mt-2">Send leads via webhook or Make.com to see them here</p>
        </GlassCard>
      )}

      {leads.length > 0 && (
        <>
        {/* Leads Over Time Chart */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <div>
              <h2 className="text-base sm:text-headline-md font-semibold">Leads Over Time</h2>
              <p className="text-text-secondary text-[10px] sm:text-xs mt-0.5">Last 14 days</p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-primary rounded-full" />
                <span className="text-text-secondary">Leads Created</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-secondary rounded-full" />
                <span className="text-text-secondary">AI Enriched</span>
              </div>
            </div>
          </div>
          <InteractiveChart leads={leads} />
        </GlassCard>

        {/* Recent Leads Table */}
        <GlassCard>
          <h2 className="text-base sm:text-headline-md font-semibold mb-3 sm:mb-4">Recent Leads</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border-subtle">
                  <th className="text-left py-2 sm:py-3 px-1 sm:px-2 text-[10px] sm:text-xs uppercase tracking-wider text-text-secondary font-semibold whitespace-nowrap">Lead</th>
                  <th className="text-left py-2 sm:py-3 px-1 sm:px-2 text-[10px] sm:text-xs uppercase tracking-wider text-text-secondary font-semibold whitespace-nowrap hidden sm:table-cell">Company</th>
                  <th className="text-left py-2 sm:py-3 px-1 sm:px-2 text-[10px] sm:text-xs uppercase tracking-wider text-text-secondary font-semibold whitespace-nowrap">Source</th>
                  <th className="text-left py-2 sm:py-3 px-1 sm:px-2 text-[10px] sm:text-xs uppercase tracking-wider text-text-secondary font-semibold whitespace-nowrap">Stage</th>
                  <th className="text-left py-2 sm:py-3 px-1 sm:px-2 text-[10px] sm:text-xs uppercase tracking-wider text-text-secondary font-semibold whitespace-nowrap">Score</th>
                </tr>
              </thead>
              <tbody>
                {tableLeads.map((lead) => (
                  <tr key={lead.id} className="border-b border-border-subtle/50 hover:bg-surface-container-high/30 transition-colors">
                    <td className="py-2 sm:py-3 px-1 sm:px-2">
                      <Link href={`/leads/${lead.id}`} className="flex items-center gap-2 sm:gap-3 hover:text-primary transition-colors group">
                        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary text-[10px] sm:text-xs font-semibold group-hover:bg-primary/15 group-hover:text-primary-light transition-colors shrink-0">
                          {lead.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                        </div>
                        <span className="font-medium truncate max-w-[80px] sm:max-w-none">{lead.name}</span>
                      </Link>
                    </td>
                    <td className="py-2 sm:py-3 px-1 sm:px-2 text-text-secondary hidden sm:table-cell">{lead.company || "—"}</td>
                    <td className="py-2 sm:py-3 px-1 sm:px-2"><StatusBadge label={formatSource(lead.source).substring(0, 3)} color="purple" /></td>
                    <td className="py-2 sm:py-3 px-1 sm:px-2"><StatusBadge label={getStageColor(lead.pipelineStage) === "green" ? "Won" : getStageColor(lead.pipelineStage) === "red" ? "Lost" : "Active"} color={getStageColor(lead.pipelineStage)} /></td>
                    <td className="py-2 sm:py-3 px-1 sm:px-2">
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
