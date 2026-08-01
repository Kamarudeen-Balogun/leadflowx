"use client";

import { useState, useMemo, useEffect } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// Types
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
  estimatedValue?: number;
}

interface ChartDataPoint {
  date: string;
  day: string;
  dayNum: number;
  totalLeads: number;
  highIntent: number;
  wonLeads: number;
  lostLeads: number;
  revenue: number;
  lostRevenue: number;
  qualified: number;
}

interface DataSeries {
  key: string;
  label: string;
  color: string;
  enabled: boolean;
}

// Utility functions
function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getDayName(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

// Build comprehensive chart data
function buildChartData(leads: Lead[], timeframe: number, highIntentThreshold: number): ChartDataPoint[] {
  const today = new Date();
  const result: ChartDataPoint[] = [];

  for (let i = timeframe - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const dayLeads = leads.filter((l) => {
      const created = new Date(l.createdAt);
      return created >= dayStart && created < dayEnd;
    });

    const wonLeads = dayLeads.filter(l => l.pipelineStage === "CLOSED_WON");
    const lostLeads = dayLeads.filter(l => l.pipelineStage === "CLOSED_LOST");
    const highIntent = dayLeads.filter(l => l.intentScore >= highIntentThreshold);
    const qualified = dayLeads.filter(l => l.pipelineStage === "READY_FOR_HUMAN");

    const revenue = wonLeads.reduce((sum, l) => sum + (l.estimatedValue || 1000), 0);
    const lostRevenue = lostLeads.reduce((sum, l) => sum + (l.estimatedValue || 1000), 0);

    result.push({
      date: formatDate(d),
      day: getDayName(d),
      dayNum: d.getDate(),
      totalLeads: dayLeads.length,
      highIntent: highIntent.length,
      wonLeads: wonLeads.length,
      lostLeads: lostLeads.length,
      revenue,
      lostRevenue,
      qualified: qualified.length,
    });
  }

  return result;
}

// Mini Toggle Chip Component
function ToggleChip({ 
  label, 
  color, 
  enabled, 
  onChange 
}: { 
  label: string; 
  color: string; 
  enabled: boolean; 
  onChange: () => void;
}) {
  return (
    <button
      onClick={onChange}
      className={`
        inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold
        transition-all duration-200 border
        ${enabled 
          ? 'border-transparent shadow-sm' 
          : 'border-border-subtle/50 opacity-40 hover:opacity-70'
        }
      `}
      style={{
        backgroundColor: enabled ? `${color}15` : 'transparent',
        color: enabled ? color : 'var(--color-text-secondary)',
        borderColor: enabled ? `${color}50` : undefined,
      }}
    >
      <span 
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: enabled ? color : 'var(--color-text-tertiary)' }}
      />
      {label}
    </button>
  );
}

// Timeframe Selector
function TimeframeSelector({ 
  value, 
  onChange 
}: { 
  value: number; 
  onChange: (val: 7 | 14 | 30 | 60 | 90) => void;
}) {
  const options: { value: 7 | 14 | 30 | 60 | 90; label: string }[] = [
    { value: 7, label: "7D" },
    { value: 14, label: "14D" },
    { value: 30, label: "30D" },
    { value: 60, label: "60D" },
    { value: 90, label: "90D" },
  ];

  return (
    <div className="flex items-center gap-0.5 bg-surface-container/50 rounded-lg p-0.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`
            px-2 py-0.5 text-[10px] font-semibold rounded-md transition-all duration-200
            ${value === opt.value 
              ? 'bg-primary text-white shadow-sm' 
              : 'text-text-secondary hover:text-text-primary hover:bg-surface-container-high'
            }
          `}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// Custom Tooltip Component
function CustomTooltip({ 
  active, 
  payload, 
  label,
  series 
}: { 
  active?: boolean; 
  payload?: any[]; 
  label?: string;
  series: DataSeries[];
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="glass-overlay px-3 py-2 rounded-lg shadow-xl min-w-[120px]">
      <p className="text-xs font-semibold text-text-primary mb-2">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, index) => {
          const seriesItem = series.find(s => s.key === entry.dataKey);
          if (!seriesItem) return null;
          return (
            <div key={index} className="flex items-center justify-between gap-3">
              <span className="text-[10px] text-text-secondary">{seriesItem.label}</span>
              <span className="text-[10px] font-semibold" style={{ color: entry.color }}>
                {entry.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Main Chart Component - Area Chart with Recharts
export function AdvancedChart({ leads, timeframe: initialTimeframe = 7, highIntentThreshold = 80, onTimeframeChange }: { leads: Lead[]; timeframe?: 7 | 14 | 30 | 60 | 90; highIntentThreshold?: number; onTimeframeChange?: (val: 7 | 14 | 30 | 60 | 90) => void }) {
  const [timeframe, setTimeframe] = useState<7 | 14 | 30 | 60 | 90>(initialTimeframe);

  // If the parent controls/updates the timeframe (e.g. hydrating a remembered
  // choice from localStorage after mount), keep the chart's window in sync.
  useEffect(() => {
    setTimeframe(initialTimeframe);
  }, [initialTimeframe]);

  // Keep an external listener (e.g. the dashboard KPI cards) in sync with the
  // selected window so they cover the same range as the chart.
  const handleTimeframeChange = (val: 7 | 14 | 30 | 60 | 90) => {
    setTimeframe(val);
    onTimeframeChange?.(val);
  };

  // Data series configuration - ordered by typical volume (largest first for background rendering)
  // By default, only show Leads and High Intent
  const [series, setSeries] = useState<DataSeries[]>([
    { key: "totalLeads", label: "Leads", color: "#3B82F6", enabled: true },
    { key: "highIntent", label: "High Intent", color: "#8B5CF6", enabled: true },
    { key: "qualified", label: "Qualified", color: "#F59E0B", enabled: false },
    { key: "wonLeads", label: "Won", color: "#10B981", enabled: false },
    { key: "lostLeads", label: "Lost", color: "#EF4444", enabled: false },
  ]);

  const chartData = useMemo(() => buildChartData(leads, timeframe, highIntentThreshold), [leads, timeframe, highIntentThreshold]);

  const toggleSeries = (key: string) => {
    setSeries(prev => 
      prev.map(s => s.key === key ? { ...s, enabled: !s.enabled } : s)
    );
  };

  // Calculate totals for summary
  const totals = useMemo(() => {
    return chartData.reduce((acc, d) => ({
      totalLeads: acc.totalLeads + d.totalLeads,
      highIntent: acc.highIntent + d.highIntent,
      wonLeads: acc.wonLeads + d.wonLeads,
      lostLeads: acc.lostLeads + d.lostLeads,
      revenue: acc.revenue + d.revenue,
      lostRevenue: acc.lostRevenue + d.lostRevenue,
      qualified: acc.qualified + d.qualified,
    }), { totalLeads: 0, highIntent: 0, wonLeads: 0, lostLeads: 0, revenue: 0, lostRevenue: 0, qualified: 0 });
  }, [chartData]);

  const enabledSeries = series.filter(s => s.enabled);

  // Calculate Y-axis domain and ticks based on enabled series
  const yAxisConfig = useMemo(() => {
    let maxVal = 0;
    enabledSeries.forEach(s => {
      const seriesMax = Math.max(...chartData.map(d => d[s.key as keyof ChartDataPoint] as number), 0);
      if (seriesMax > maxVal) maxVal = seriesMax;
    });
    
    // Calculate appropriate tick interval based on max value
    let tickInterval = 1;
    let roundedMax = maxVal;
    
    if (maxVal <= 10) {
      tickInterval = 2;
      roundedMax = Math.ceil(maxVal / 2) * 2;
    } else if (maxVal <= 20) {
      tickInterval = 5;
      roundedMax = Math.ceil(maxVal / 5) * 5;
    } else if (maxVal <= 50) {
      tickInterval = 10;
      roundedMax = Math.ceil(maxVal / 10) * 10;
    } else if (maxVal <= 100) {
      tickInterval = 20;
      roundedMax = Math.ceil(maxVal / 20) * 20;
    } else if (maxVal <= 500) {
      tickInterval = 100;
      roundedMax = Math.ceil(maxVal / 100) * 100;
    } else if (maxVal <= 1000) {
      tickInterval = 200;
      roundedMax = Math.ceil(maxVal / 200) * 200;
    } else if (maxVal <= 5000) {
      tickInterval = 1000;
      roundedMax = Math.ceil(maxVal / 1000) * 1000;
    } else {
      tickInterval = Math.ceil(maxVal / 5 / 1000) * 1000;
      roundedMax = Math.ceil(maxVal / tickInterval) * tickInterval;
    }
    
    // Ensure minimum of 1 tick interval
    roundedMax = Math.max(roundedMax, tickInterval);
    
    // Generate ticks
    const ticks = [];
    for (let i = 0; i <= roundedMax; i += tickInterval) {
      ticks.push(i);
    }
    
    return { domain: [0, roundedMax], ticks };
  }, [chartData, enabledSeries]);

  // Determine label interval based on timeframe
  const labelInterval = timeframe <= 14 ? 0 : timeframe <= 30 ? 2 : 6;

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* Header with toggles and timeframe */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {series.map(s => (
            <ToggleChip
              key={s.key}
              label={s.label}
              color={s.color}
              enabled={s.enabled}
              onChange={() => toggleSeries(s.key)}
            />
          ))}
        </div>
        <TimeframeSelector value={timeframe} onChange={handleTimeframeChange} />
      </div>

      {/* Area Chart */}
      <div className="bg-surface-container/20 rounded-lg sm:rounded-xl p-2 sm:p-3" style={{ height: '180px' }}>
        {enabledSeries.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <span className="material-symbols-outlined text-3xl text-text-secondary mb-1">show_chart</span>
              <p className="text-xs text-text-secondary">Select a metric to display</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
            >
              <defs>
                {series.map(s => (
                  <linearGradient key={s.key} id={`gradient-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid 
                strokeDasharray="3 3" 
                stroke="var(--color-border-subtle)" 
                strokeOpacity={0.3} 
                vertical={false}
              />
              <XAxis 
                dataKey="date"
                tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
                tickLine={false}
                axisLine={{ stroke: 'var(--color-border-subtle)', strokeOpacity: 0.3 }}
                interval={labelInterval}
                tickMargin={5}
              />
              <YAxis 
                tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }}
                tickLine={false}
                axisLine={{ stroke: 'var(--color-border-subtle)', strokeOpacity: 0.3 }}
                tickMargin={5}
                domain={yAxisConfig.domain}
                ticks={yAxisConfig.ticks}
                allowDecimals={false}
              />
              <Tooltip 
                content={<CustomTooltip series={series} />}
                cursor={{ 
                  stroke: 'var(--color-text-secondary)', 
                  strokeOpacity: 0.3,
                  strokeWidth: 1
                }}
              />
              {/* Render areas in order - larger volume first (background) */}
              {series.filter(s => s.enabled).map(s => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  stroke={s.color}
                  strokeWidth={1.5}
                  fill={`url(#gradient-${s.key})`}
                  fillOpacity={0.15}
                  animationDuration={300}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Period Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {series.filter(s => s.enabled).slice(0, 4).map(s => {
          const value = totals[s.key as keyof typeof totals];
          return (
            <div 
              key={s.key}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-surface-container/30"
            >
              <div 
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[9px] text-text-secondary uppercase tracking-wider">{s.label}</p>
                <p className="text-xs font-bold" style={{ color: s.color }}>
                  {s.key === 'revenue' || s.key === 'lostRevenue' 
                    ? `$${value.toLocaleString()}`
                    : value.toLocaleString()
                  }
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default AdvancedChart;