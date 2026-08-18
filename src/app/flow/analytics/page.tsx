"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { GlassCard } from "@/components/ui/GlassCard";

// ─── Admin Analytics Dashboard ───────────────────────────────────────────────
// Platform-wide business + product analytics. Admin-only: the page verifies the
// caller's role via /api/settings and redirects non-admins. All data comes from
// /api/flow/analytics (itself admin-gated server-side).

interface AnalyticsData {
  rangeDays: number;
  overview: {
    totalUsers: number;
    verifiedUsers: number;
    optedOutUsers: number;
    activeUsers30d: number;
    totalOrgs: number;
    paidOrgs: number;
    freeOrgs: number;
    conversionRate: number;
    trialsActive: number;
    trialsExpiringSoon: number;
    totalLeads: number;
    leadsWon: number;
    newUsersInRange: number;
    newLeadsInRange: number;
    emailsSentInRange: number;
  };
  planMix: Record<string, number>;
  timeseries: { date: string; signups: number; leads: number; emails: number }[];
  marketingBySegment: { segment: string; count: number }[];
  creditConsumption: { actionType: string; count: number; credits: number }[];
  usage: {
    byEvent: { event: string; count: number }[];
    topFeatures: { label: string | null; count: number }[];
    topPages: { path: string | null; count: number }[];
    hasData: boolean;
  };
  recentSignups: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    org: string | null;
    plan: string;
  }[];
}

const RANGES = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
];

const PIE_COLORS = ["#6366f1", "#22c55e", "#eab308", "#ef4444", "#06b6d4", "#a855f7"];

function StatCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: string;
}) {
  return (
    <GlassCard className="!p-4">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs text-text-secondary truncate">{label}</p>
          <p className="text-2xl font-bold text-text-primary mt-1">{value}</p>
          {sub && <p className="text-xs text-text-secondary mt-1 truncate">{sub}</p>}
        </div>
        <span className="material-symbols-outlined text-primary/70 shrink-0">{icon}</span>
      </div>
    </GlassCard>
  );
}

function fmt(n: number): string {
  return n.toLocaleString();
}

function shortDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  // Verify admin role client-side; server API is the real gate.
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
      const res = await fetch(`/api/flow/analytics?days=${days}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    if (authorized) load();
  }, [authorized, load]);

  if (authorized === null || (authorized && !data && loading)) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin">
          progress_activity
        </span>
      </div>
    );
  }

  if (!authorized) return null;
  if (!data) {
    return <p className="text-text-secondary p-6">No analytics data available.</p>;
  }

  const o = data.overview;
  const planData = Object.entries(data.planMix)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Analytics</h1>
          <p className="text-sm text-text-secondary">Platform-wide business and product metrics.</p>
        </div>
        <div className="flex gap-1 p-1 bg-surface-container/60 rounded-lg border border-border-subtle">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                days === r.days
                  ? "bg-primary text-white"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total users" value={fmt(o.totalUsers)} sub={`${fmt(o.verifiedUsers)} verified`} icon="group" />
        <StatCard label="Active (30d)" value={fmt(o.activeUsers30d)} sub={`${fmt(o.optedOutUsers)} opted out`} icon="bolt" />
        <StatCard label="Paid orgs" value={fmt(o.paidOrgs)} sub={`${o.conversionRate}% conversion`} icon="paid" />
        <StatCard label="Active trials" value={fmt(o.trialsActive)} sub={`${fmt(o.trialsExpiringSoon)} expiring <7d`} icon="schedule" />
        <StatCard label="Total leads" value={fmt(o.totalLeads)} sub={`${fmt(o.leadsWon)} won`} icon="contacts" />
        <StatCard label={`New users (${data.rangeDays}d)`} value={fmt(o.newUsersInRange)} icon="person_add" />
        <StatCard label={`New leads (${data.rangeDays}d)`} value={fmt(o.newLeadsInRange)} icon="add_circle" />
        <StatCard label={`Emails sent (${data.rangeDays}d)`} value={fmt(o.emailsSentInRange)} icon="mail" />
      </div>

      {/* Growth timeseries */}
      <GlassCard>
        <h3 className="text-sm font-semibold text-text-primary mb-4">Growth over time</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.timeseries} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="gSignups" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#94a3b8" }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                labelFormatter={(l) => shortDate(String(l))}
              />
              <Area type="monotone" dataKey="signups" name="Signups" stroke="#6366f1" fill="url(#gSignups)" strokeWidth={2} />
              <Area type="monotone" dataKey="leads" name="Leads" stroke="#22c55e" fill="url(#gLeads)" strokeWidth={2} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plan mix */}
        <GlassCard>
          <h3 className="text-sm font-semibold text-text-primary mb-4">Plan distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={planData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {planData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Credit consumption */}
        <GlassCard>
          <h3 className="text-sm font-semibold text-text-primary mb-4">Credit consumption by action</h3>
          {data.creditConsumption.length === 0 ? (
            <p className="text-xs text-text-secondary">No credit usage in this range.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.creditConsumption} layout="vertical" margin={{ left: 20, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis type="category" dataKey="actionType" tick={{ fontSize: 10, fill: "#94a3b8" }} width={110} />
                  <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="credits" name="Credits" fill="#a855f7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Product usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard>
          <h3 className="text-sm font-semibold text-text-primary mb-1">Top features used</h3>
          <p className="text-xs text-text-secondary mb-4">From in-app usage tracking.</p>
          {!data.usage.hasData || data.usage.topFeatures.length === 0 ? (
            <p className="text-xs text-text-secondary">
              No feature-usage data yet. Events will appear as users interact with tracked actions.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.usage.topFeatures.map((f) => (
                <li key={f.label} className="flex items-center justify-between text-sm">
                  <span className="text-text-primary truncate">{f.label}</span>
                  <span className="text-text-secondary tabular-nums">{fmt(f.count)}</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard>
          <h3 className="text-sm font-semibold text-text-primary mb-1">Most visited pages</h3>
          <p className="text-xs text-text-secondary mb-4">Page views in the selected range.</p>
          {!data.usage.hasData || data.usage.topPages.length === 0 ? (
            <p className="text-xs text-text-secondary">No page-view data yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.usage.topPages.map((p) => (
                <li key={p.path} className="flex items-center justify-between text-sm">
                  <span className="text-text-primary truncate">{p.path}</span>
                  <span className="text-text-secondary tabular-nums">{fmt(p.count)}</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>

      {/* Marketing by segment */}
      <GlassCard>
        <h3 className="text-sm font-semibold text-text-primary mb-4">Lifecycle emails sent by segment ({data.rangeDays}d)</h3>
        {data.marketingBySegment.length === 0 ? (
          <p className="text-xs text-text-secondary">No lifecycle emails sent in this range.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.marketingBySegment} margin={{ left: -12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="segment" tick={{ fontSize: 9, fill: "#94a3b8" }} interval={0} angle={-25} textAnchor="end" height={70} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Sent" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </GlassCard>

      {/* Recent signups */}
      <GlassCard>
        <h3 className="text-sm font-semibold text-text-primary mb-4">Recent signups</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-text-secondary border-b border-border-subtle">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Email</th>
                <th className="pb-2 font-medium">Org</th>
                <th className="pb-2 font-medium">Plan</th>
                <th className="pb-2 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.recentSignups.map((u) => (
                <tr key={u.id} className="border-b border-border-subtle/50">
                  <td className="py-2 text-text-primary">{u.name || "—"}</td>
                  <td className="py-2 text-text-secondary">{u.email}</td>
                  <td className="py-2 text-text-secondary">{u.org || "—"}</td>
                  <td className="py-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        u.plan === "free"
                          ? "bg-surface-container text-text-secondary"
                          : "bg-primary/15 text-primary"
                      }`}
                    >
                      {u.plan}
                    </span>
                  </td>
                  <td className="py-2 text-text-secondary">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
