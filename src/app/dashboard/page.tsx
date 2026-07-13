"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { GlassCard } from "@/components/ui/GlassCard";
import { ShimmerStat } from "@/components/ui/ShimmerCard";

// Dynamic import with loading placeholder for the heavy chart component
const AdvancedChart = dynamic(
  () => import("@/components/ui/AdvancedChart").then((mod) => mod.AdvancedChart),
  { 
    loading: () => (
      <div className="h-48 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    ),
    ssr: false 
  }
);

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


// All possible lead sources from the schema
const ALL_SOURCES = [
  "WEB_FORM",
  "CAMPAIGN",
  "LINKEDIN",
  "REFERRAL",
  "CONFERENCE",
  "COLD_OUTREACH",
  "WEBHOOK",
  "MAKE_COM",
  "API",
  "FACEBOOK_ADS",
  "INSTAGRAM_ADS",
  "GOOGLE_ADS",
  "LINKEDIN_ADS",
  "CHAT_WIDGET",
  "EMAIL_INBOUND",
  "LINKEDIN_ORGANIC",
  "TWITTER",
  "TWITTER_ORGANIC",
  "OTHER",
];

// Calculate source percentages - includes ALL sources, even those with 0 leads
function calculateSourceStats(leads: Lead[]) {
  const sourceCounts: Record<string, number> = {};
  
  // Initialize all sources with 0
  ALL_SOURCES.forEach((source) => {
    sourceCounts[formatSource(source)] = 0;
  });
  
  // Count leads for each source
  leads.forEach((lead) => {
    const source = formatSource(lead.source);
    sourceCounts[source] = (sourceCounts[source] || 0) + 1;
  });

  const total = leads.length || 1;
  const sources = Object.entries(sourceCounts).map(([name, count]) => ({
    name,
    percentage: Math.round((count / total) * 100),
    count,
  }));

  // Sort by percentage descending (highest first, 0% at bottom)
  sources.sort((a, b) => b.percentage - a.percentage);

  return sources;
}

export default function DashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [targets, setTargets] = useState({
    highIntentTarget: 10,
    enrichmentRateTarget: 80,
    highIntentThreshold: 80,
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
            highIntentThreshold: parseInt(settingsData.highIntentThreshold) || 80,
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

  // Calculate trends based on 7-day period for KPI cards
  // We compare: Current 7 days vs Previous 7 days (7-14 days ago)
  const kpiTimeframe = 7;
  const now = new Date();
  const currentPeriodStart = new Date(now.getTime() - kpiTimeframe * 24 * 60 * 60 * 1000);
  const previousPeriodStart = new Date(now.getTime() - kpiTimeframe * 2 * 24 * 60 * 60 * 1000);

  // Leads in current period (last 7 days)
  const currentPeriodLeads = leads.filter((l) => new Date(l.createdAt) >= currentPeriodStart);
  
  // Leads in previous period (7-14 days ago) - this is what we compare against
  const previousPeriodLeads = leads.filter((l) => {
    const created = new Date(l.createdAt);
    return created >= previousPeriodStart && created < currentPeriodStart;
  });

  // Get the threshold from settings
  const threshold = targets.highIntentThreshold;

  // DISPLAY VALUES: Show counts from CURRENT PERIOD (last 7 days)
  // This makes the trend meaningful - the number and trend are from the same time period
  const currentPeriodTotal = currentPeriodLeads.length;
  const currentPeriodHighIntent = currentPeriodLeads.filter((l) => l.intentScore >= threshold).length;
  const currentPeriodAIQualifying = currentPeriodLeads.filter((l) => l.pipelineStage === "AI_QUALIFYING").length;
  const currentPeriodQualified = currentPeriodLeads.filter((l) => l.pipelineStage === "READY_FOR_HUMAN").length;

  // PREVIOUS PERIOD VALUES: For trend comparison
  const previousPeriodTotal = previousPeriodLeads.length;
  const previousPeriodHighIntent = previousPeriodLeads.filter((l) => l.intentScore >= threshold).length;
  const previousPeriodAIQualifying = previousPeriodLeads.filter((l) => l.pipelineStage === "AI_QUALIFYING").length;
  const previousPeriodQualified = previousPeriodLeads.filter((l) => l.pipelineStage === "READY_FOR_HUMAN").length;

  // TREND CALCULATIONS: Percentage change from previous period to current period
  // Formula: ((current - previous) / previous) * 100
  // If previous is 0, we show +100% if current > 0, or 0% if current is also 0
  
  const calculateTrend = (current: number, previous: number): number => {
    if (previous === 0) {
      // No leads in previous period
      return current > 0 ? 100 : 0; // +100% if we have leads now, 0% if still no leads
    }
    // Normal calculation
    return Math.round(((current - previous) / previous) * 100);
  };

  const leadTrend = calculateTrend(currentPeriodTotal, previousPeriodTotal);
  const aiQualifyingTrend = calculateTrend(currentPeriodAIQualifying, previousPeriodAIQualifying);
  const highIntentTrend = calculateTrend(currentPeriodHighIntent, previousPeriodHighIntent);
  const qualifiedTrend = calculateTrend(currentPeriodQualified, previousPeriodQualified);

  const kpis = [
    {
      label: "Total Leads",
      value: currentPeriodTotal.toLocaleString(),
      trend: leadTrend,
      icon: "people",
      iconBg: "bg-primary",
    },
    {
      label: "AI Processing",
      value: currentPeriodAIQualifying.toLocaleString(),
      trend: aiQualifyingTrend,
      icon: "auto_awesome",
      iconBg: "bg-secondary",
    },
    {
      label: "Qualified Leads",
      value: currentPeriodQualified.toLocaleString(),
      trend: qualifiedTrend,
      icon: "check_circle",
      iconBg: "bg-tertiary",
    },
    {
      label: "High-Intent",
      value: currentPeriodHighIntent.toLocaleString(),
      trend: highIntentTrend,
      icon: "trending_up",
      iconBg: "bg-secondary",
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
    <div className="w-full space-y-3 sm:space-y-6 pb-20 sm:pb-0 animate-fade-in px-1 sm:px-0">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base sm:text-headline-xl font-bold tracking-tight">Command Dashboard</h1>
          <p className="text-text-secondary text-[11px] sm:text-sm mt-0.5 sm:mt-1">Autonomous lead intelligence overview</p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-text-secondary">
          <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-tertiary animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
          LIVE
        </div>
      </div>

      {/* KPI Cards - Compact mobile grid */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4">
        {kpis.map((kpi) => (
          <GlassCard 
            key={kpi.label} 
            className="flex items-center gap-2 sm:gap-3 p-2.5 sm:p-4 hover:border-primary/20 transition-all duration-200"
          >
            <div className={`w-7 h-7 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-white shrink-0 ${kpi.iconBg}`}>
              <span className="material-symbols-outlined text-sm sm:text-xl">{kpi.icon}</span>
            </div>
            <div className="flex-1 min-w-0 overflow-hidden">
              <p className="text-lg sm:text-2xl font-extrabold tracking-tight leading-tight truncate">{kpi.value}</p>
              <p className="text-text-secondary text-[9px] sm:text-xs uppercase tracking-wider font-semibold mt-0.5 truncate">{kpi.label}</p>
            </div>
            <div className={`hidden sm:flex items-center gap-0.5 text-xs font-semibold ${
              kpi.trend > 0 
                ? 'text-tertiary' 
                : kpi.trend < 0 
                  ? 'text-error' 
                  : 'text-text-secondary'
            }`}>
              <span className="material-symbols-outlined text-sm">
                {kpi.trend > 0 ? 'trending_up' : kpi.trend < 0 ? 'trending_down' : 'trending_flat'}
              </span>
              {kpi.trend > 0 ? `+${kpi.trend}%` : kpi.trend < 0 ? `${kpi.trend}%` : '—'}
            </div>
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
        {/* Charts Row - Lead Flow + Lead Sources */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-6">
          {/* Lead Flow Chart */}
          <GlassCard className="lg:col-span-2 overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm sm:text-headline-md font-semibold">Lead Flow</h2>
            </div>
            <AdvancedChart leads={leads} highIntentThreshold={targets.highIntentThreshold} />
          </GlassCard>

          {/* Lead Sources Card */}
          <GlassCard className="overflow-hidden flex flex-col">
            <h2 className="text-sm sm:text-headline-md font-semibold mb-2 sm:mb-4 shrink-0">Lead Sources</h2>
            <div className="flex flex-col gap-1.5 sm:gap-2 flex-1 min-h-0 overflow-y-auto pr-1" style={{ maxHeight: '180px' }}>
              {calculateSourceStats(leads).slice(0, 8).map((source, i) => {
                const colors = [
                  "bg-primary",
                  "bg-secondary", 
                  "bg-tertiary",
                  "bg-warning",
                  "bg-error",
                  "bg-primary-light",
                  "bg-secondary-light",
                  "bg-tertiary-light",
                ];
                const colorClass = colors[i % colors.length];
                return (
                  <div key={source.name} className="flex items-center justify-between py-0.5 sm:py-1 shrink-0">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                      <div className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${colorClass}`} />
                      <span className="text-xs sm:text-sm text-text-secondary truncate">{source.name}</span>
                    </div>
                    <span className={`text-xs sm:text-sm font-semibold shrink-0 ml-2 ${source.percentage > 0 ? 'text-text-primary' : 'text-text-tertiary'}`}>
                      {source.percentage}%
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>

        {/* Recent Leads Table */}
        <div className="card overflow-hidden">
          <div className="card-header">
            <h3 className="card-title text-sm sm:text-base">Recent Leads</h3>
            <Link href="/pipeline" className="btn btn-ghost btn-sm text-xs sm:text-sm">View All</Link>
          </div>
          <div className="table-container overflow-x-auto -mx-2 sm:mx-0">
            <table className="table w-full">
              <thead>
                <tr>
                  <th className="text-[10px] sm:text-xs">Name</th>
                  <th className="text-[10px] sm:text-xs hidden sm:table-cell">Company</th>
                  <th className="text-[10px] sm:text-xs">Score</th>
                  <th className="text-[10px] sm:text-xs">Status</th>
                  <th className="text-[10px] sm:text-xs hidden sm:table-cell">Source</th>
                  <th className="text-[10px] sm:text-xs">Created</th>
                </tr>
              </thead>
              <tbody>
                {tableLeads.map((lead) => (
                  <tr 
                    key={lead.id} 
                    onClick={() => window.location.href = `/leads/${lead.id}`}
                    className="cursor-pointer"
                  >
                    <td>
                      <div className="lead-name-cell">
                        <div className="avatar avatar-sm w-6 h-6 sm:w-7 sm:h-7 text-[9px] sm:text-[10px]">
                          {lead.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                        </div>
                        <span className="text-xs sm:text-sm truncate max-w-[80px] sm:max-w-none">{lead.name}</span>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell text-xs sm:text-sm">{lead.company || "—"}</td>
                    <td>
                      <span className={`badge text-[10px] sm:text-xs ${lead.intentScore >= 80 ? 'badge-tertiary' : lead.intentScore >= 50 ? 'badge-warning' : 'badge-error'}`}>
                        {lead.intentScore}
                      </span>
                    </td>
                    <td>
                      <span className={`badge text-[10px] sm:text-xs ${
                        lead.pipelineStage === "READY_FOR_HUMAN" ? "badge-tertiary" : 
                        lead.pipelineStage === "HIGH_INTENT" ? "badge-primary" :
                        lead.pipelineStage === "AI_QUALIFYING" ? "badge-warning" :
                        lead.pipelineStage === "CLOSED_WON" ? "badge-tertiary" :
                        lead.pipelineStage === "CLOSED_LOST" ? "badge-error" :
                        "badge-secondary"
                      }`}>
                        {lead.pipelineStage === "READY_FOR_HUMAN" ? "Qualified" : 
                         lead.pipelineStage === "HIGH_INTENT" ? "High Intent" :
                         lead.pipelineStage === "AI_QUALIFYING" ? "AI Processing" :
                         lead.pipelineStage === "CLOSED_WON" ? "Won" :
                         lead.pipelineStage === "CLOSED_LOST" ? "Lost" :
                         lead.pipelineStage === "INBOUND" ? "New" : formatStage(lead.pipelineStage)}
                      </span>
                    </td>
                    <td className="hidden sm:table-cell text-xs sm:text-sm">{formatSource(lead.source)}</td>
                    <td className="text-xs sm:text-sm">
                      {new Date(lead.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </div>
  );
}
