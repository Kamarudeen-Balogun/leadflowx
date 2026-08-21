"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { NewMeetingModal } from "@/components/ui/NewMeetingModal";

interface AvailabilityRule {
  day: number;
  start: string;
  end: string;
}
interface Profile {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  timezone: string;
  slotMinutes: number;
  bufferMinutes: number;
  availability: string;
  isActive: boolean;
  meetingType: string;
  meetingLocation: string | null;
}
interface Meeting {
  id: string;
  title: string;
  inviteeName: string;
  inviteeEmail: string;
  startsAt: string;
  endsAt: string;
  status: string;
  location: string | null;
  createdBy: string; // "host" | "invitee"
  lead?: { id: string; name: string; email: string; company: string | null } | null;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type TimeTab = "upcoming" | "past" | "cancelled" | "all";
type SourceTab = "all" | "host" | "public";

const STATUS_META: Record<string, { label: string; className: string }> = {
  confirmed: { label: "Confirmed", className: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  pending: { label: "Pending", className: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  completed: { label: "Completed", className: "text-blue-400 bg-blue-500/10 border-blue-500/30" },
  cancelled: { label: "Cancelled", className: "text-slate-400 bg-slate-500/10 border-slate-500/40" },
};

export default function SchedulingPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rules, setRules] = useState<AvailabilityRule[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);

  // Reschedule editor: the meeting being edited plus a datetime-local buffer.
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [editStart, setEditStart] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

  // Management view state.
  const [timeTab, setTimeTab] = useState<TimeTab>("upcoming");
  const [sourceTab, setSourceTab] = useState<SourceTab>("all");
  const [query, setQuery] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [showNewMeeting, setShowNewMeeting] = useState(false);

  // "now" captured on mount so render stays pure (no Date.now() during render).
  const [nowTs, setNowTs] = useState(0);

  const load = useCallback(async () => {
    try {
      const [pRes, mRes] = await Promise.all([
        fetch("/api/booking-profile"),
        fetch("/api/meetings"), // no scope → all statuses/windows (up to 200)
      ]);
      const pJson = await pRes.json().catch(() => ({}));
      const mJson = await mRes.json().catch(() => ({}));
      if (pRes.ok && pJson.profile) {
        setProfile(pJson.profile);
        try {
          setRules(JSON.parse(pJson.profile.availability || "[]"));
        } catch {
          setRules([]);
        }
      }
      if (mRes.ok) setMeetings(mJson.meetings || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setNowTs(Date.now());
    load();
  }, [load]);

  function addRule(day: number) {
    setRules((r) => [...r, { day, start: "09:00", end: "17:00" }]);
  }
  function updateRule(idx: number, patch: Partial<AvailabilityRule>) {
    setRules((r) => r.map((rule, i) => (i === idx ? { ...rule, ...patch } : rule)));
  }
  function removeRule(idx: number) {
    setRules((r) => r.filter((_, i) => i !== idx));
  }

  async function save() {
    if (!profile) return;
    setSaving(true);
    try {
      const res = await fetch("/api/booking-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: profile.title,
          description: profile.description,
          slotMinutes: profile.slotMinutes,
          bufferMinutes: profile.bufferMinutes,
          isActive: profile.isActive,
          slug: profile.slug,
          availability: rules,
          meetingType: profile.meetingType,
          meetingLocation: profile.meetingLocation,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: json.error || "Could not save", variant: "info", icon: "error" });
      } else {
        setProfile(json.profile);
        setToast({ message: "Booking page saved", variant: "success", icon: "check_circle" });
      }
    } finally {
      setSaving(false);
    }
  }

  async function cancelMeeting(id: string) {
    const res = await fetch(`/api/meetings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    if (res.ok) {
      // Keep it in the list (visible under the Cancelled tab), just flip status.
      setMeetings((list) => list.map((x) => (x.id === id ? { ...x, status: "cancelled" } : x)));
      setToast({ message: "Meeting cancelled — invitee notified", variant: "success", icon: "check_circle" });
    } else {
      setToast({ message: "Could not cancel meeting", variant: "info", icon: "error" });
    }
  }

  // Convert a Date to the value a <input type="datetime-local"> expects (local
  // wall-clock, no timezone suffix).
  function toLocalInput(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function openReschedule(m: Meeting) {
    setEditing(m);
    setEditStart(toLocalInput(new Date(m.startsAt)));
  }

  async function submitReschedule() {
    if (!editing || !editStart) return;
    setRescheduling(true);
    try {
      const start = new Date(editStart);
      const durationMs = new Date(editing.endsAt).getTime() - new Date(editing.startsAt).getTime();
      const end = new Date(start.getTime() + durationMs);
      const res = await fetch(`/api/meetings/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startsAt: start.toISOString(), endsAt: end.toISOString() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: json.error || "Could not reschedule", variant: "info", icon: "error" });
        return;
      }
      setMeetings((list) =>
        list.map((x) => (x.id === editing.id ? { ...x, startsAt: json.meeting.startsAt, endsAt: json.meeting.endsAt } : x)),
      );
      setEditing(null);
      setToast({ message: "Meeting rescheduled — everyone notified", variant: "success", icon: "check_circle" });
    } finally {
      setRescheduling(false);
    }
  }

  const publicUrl = profile ? `${typeof window !== "undefined" ? window.location.origin : ""}/book/${profile.slug}` : "";

  // ── Derived management data ────────────────────────────────────────────────
  const stats = useMemo(() => {
    const weekAhead = nowTs + 7 * 24 * 60 * 60_000;
    let upcoming = 0, thisWeek = 0, publicBookings = 0, cancelled = 0;
    for (const m of meetings) {
      const start = new Date(m.startsAt).getTime();
      const isCancelled = m.status === "cancelled";
      if (isCancelled) { cancelled++; continue; }
      if (start >= nowTs) {
        upcoming++;
        if (start <= weekAhead) thisWeek++;
        if (m.createdBy === "invitee") publicBookings++;
      }
    }
    return { upcoming, thisWeek, publicBookings, cancelled };
  }, [meetings, nowTs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = meetings.filter((m) => {
      const start = new Date(m.startsAt).getTime();
      const isCancelled = m.status === "cancelled";

      // Time window
      if (timeTab === "cancelled" && !isCancelled) return false;
      if (timeTab === "upcoming" && (isCancelled || start < nowTs)) return false;
      if (timeTab === "past" && (isCancelled || start >= nowTs)) return false;
      // "all" → no time filter

      // Source
      if (sourceTab === "host" && m.createdBy !== "host") return false;
      if (sourceTab === "public" && m.createdBy !== "invitee") return false;

      // Search
      if (q) {
        const hay = `${m.title} ${m.inviteeName} ${m.inviteeEmail} ${m.lead?.company || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Upcoming ascending; everything else most-recent first.
    rows.sort((a, b) => {
      const av = new Date(a.startsAt).getTime();
      const bv = new Date(b.startsAt).getTime();
      return timeTab === "upcoming" ? av - bv : bv - av;
    });
    return rows;
  }, [meetings, timeTab, sourceTab, query, nowTs]);

  function fmtWhen(startsAt: string, endsAt: string): string {
    const s = new Date(startsAt);
    const e = new Date(endsAt);
    const date = s.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const t = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return `${date} · ${t(s)} – ${t(e)}`;
  }

  function relWhen(startsAt: string): string {
    if (!nowTs) return "";
    const diff = new Date(startsAt).getTime() - nowTs;
    const abs = Math.abs(diff);
    const mins = Math.round(abs / 60_000);
    const hrs = Math.round(abs / 3_600_000);
    const days = Math.round(abs / 86_400_000);
    let label: string;
    if (mins < 60) label = `${mins}m`;
    else if (hrs < 24) label = `${hrs}h`;
    else label = `${days}d`;
    return diff >= 0 ? `in ${label}` : `${label} ago`;
  }

  const inputClass =
    "w-full rounded-lg border border-border-subtle bg-surface-container-high px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="material-symbols-outlined animate-spin text-4xl text-text-secondary">progress_activity</span>
      </div>
    );
  }
  if (!profile) {
    return <div className="p-6 text-text-secondary">Could not load your booking profile.</div>;
  }

  const TIME_TABS: { key: TimeTab; label: string }[] = [
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past" },
    { key: "cancelled", label: "Cancelled" },
    { key: "all", label: "All" },
  ];
  const SOURCE_TABS: { key: SourceTab; label: string; icon: string }[] = [
    { key: "all", label: "All sources", icon: "filter_list" },
    { key: "host", label: "Booked by you", icon: "person" },
    { key: "public", label: "Public bookings", icon: "public" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Back link */}
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-sm text-text-secondary transition-colors hover:text-text-primary"
      >
        <span className="material-symbols-outlined text-base">arrow_back</span>
        Back to Dashboard
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Scheduling</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage every meeting — the ones you booked with leads and the ones people booked themselves through your public link.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowConfig((s) => !s)} data-tour="booking-settings">
            <span className="material-symbols-outlined text-base">tune</span>
            {showConfig ? "Hide booking settings" : "Booking page settings"}
          </Button>
          <Button variant="primary" size="sm" onClick={() => setShowNewMeeting(true)}>
            <span className="material-symbols-outlined text-base">add</span>
            New meeting
          </Button>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Upcoming", value: stats.upcoming, icon: "event_upcoming", tint: "text-primary" },
          { label: "This week", value: stats.thisWeek, icon: "date_range", tint: "text-emerald-400" },
          { label: "Public bookings", value: stats.publicBookings, icon: "public", tint: "text-violet-400" },
          { label: "Cancelled", value: stats.cancelled, icon: "event_busy", tint: "text-slate-400" },
        ].map((s) => (
          <GlassCard key={s.label} className="!p-4">
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="truncate text-xs text-text-secondary">{s.label}</p>
                <p className="mt-1 text-2xl font-bold text-text-primary">{s.value}</p>
              </div>
              <span className={`material-symbols-outlined shrink-0 ${s.tint}`}>{s.icon}</span>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Booking config (collapsible) */}
      {showConfig && (
        <div className="space-y-4">
          {/* Public link */}
          <GlassCard className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-text-primary">Your booking link</h2>
                <p className="mt-1 truncate text-sm text-text-secondary">{publicUrl}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl);
                    setToast({ message: "Link copied", variant: "success", icon: "content_copy" });
                  }}
                >
                  Copy link
                </Button>
                <a href={`/book/${profile.slug}`} target="_blank" rel="noopener noreferrer">
                  <Button variant="secondary" size="sm">Preview</Button>
                </a>
              </div>
            </div>
          </GlassCard>

          {/* Page settings */}
          <GlassCard className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-text-primary">Booking page</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Title</span>
                <input className={inputClass} value={profile.title} onChange={(e) => setProfile({ ...profile, title: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Link slug</span>
                <input className={inputClass} value={profile.slug} onChange={(e) => setProfile({ ...profile, slug: e.target.value })} />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Description</span>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={profile.description || ""}
                  onChange={(e) => setProfile({ ...profile, description: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Meeting length (minutes)</span>
                <input
                  type="number"
                  min={5}
                  max={480}
                  className={inputClass}
                  value={profile.slotMinutes}
                  onChange={(e) => setProfile({ ...profile, slotMinutes: Number(e.target.value) })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Buffer between meetings (minutes)</span>
                <input
                  type="number"
                  min={0}
                  max={240}
                  className={inputClass}
                  value={profile.bufferMinutes}
                  onChange={(e) => setProfile({ ...profile, bufferMinutes: Number(e.target.value) })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-text-secondary">Meeting type</span>
                <select
                  className={inputClass}
                  value={profile.meetingType}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      meetingType: e.target.value,
                      // Clear the stored location when switching to video.
                      meetingLocation: e.target.value === "video" ? null : profile.meetingLocation,
                    })
                  }
                >
                  <option value="video">Video call (auto Google Meet)</option>
                  <option value="in_person">In person</option>
                  <option value="phone">Phone</option>
                </select>
              </label>
              {profile.meetingType !== "video" && (
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-medium text-text-secondary">
                    {profile.meetingType === "phone" ? "Phone number invitees will call" : "Address invitees will visit"}
                  </span>
                  <input
                    className={inputClass}
                    value={profile.meetingLocation || ""}
                    placeholder={profile.meetingType === "phone" ? "e.g. +1 555 123 4567" : "e.g. 123 Main St, Suite 4"}
                    onChange={(e) => setProfile({ ...profile, meetingLocation: e.target.value })}
                  />
                </label>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <input
                type="checkbox"
                checked={profile.isActive}
                onChange={(e) => setProfile({ ...profile, isActive: e.target.checked })}
              />
              Accept new bookings
            </label>
            <p className="text-xs text-text-secondary">Availability times are interpreted in {profile.timezone}.</p>
          </GlassCard>

          {/* Weekly availability */}
          <GlassCard className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-text-primary">Weekly availability</h2>
            {DAYS.map((dayName, dayIdx) => {
              const dayRules = rules.map((r, i) => ({ r, i })).filter(({ r }) => r.day === dayIdx);
              return (
                <div key={dayIdx} className="flex flex-wrap items-center gap-2 border-b border-border-subtle py-2 last:border-0">
                  <span className="w-24 text-sm font-medium text-text-primary">{dayName}</span>
                  {dayRules.length === 0 && <span className="text-xs text-text-secondary">Unavailable</span>}
                  {dayRules.map(({ r, i }) => (
                    <div key={i} className="flex items-center gap-1">
                      <input
                        type="time"
                        value={r.start}
                        onChange={(e) => updateRule(i, { start: e.target.value })}
                        className="rounded border border-border-subtle bg-surface-container-high px-2 py-1 text-sm text-text-primary"
                      />
                      <span className="text-text-secondary">–</span>
                      <input
                        type="time"
                        value={r.end}
                        onChange={(e) => updateRule(i, { end: e.target.value })}
                        className="rounded border border-border-subtle bg-surface-container-high px-2 py-1 text-sm text-text-primary"
                      />
                      <button
                        onClick={() => removeRule(i)}
                        className="ml-1 text-text-secondary hover:text-red-400"
                        aria-label="Remove time range"
                      >
                        <span className="material-symbols-outlined text-base">close</span>
                      </button>
                    </div>
                  ))}
                  <button onClick={() => addRule(dayIdx)} className="text-xs font-medium text-primary hover:underline">
                    + Add time
                  </button>
                </div>
              );
            })}
            <div className="flex justify-end pt-1">
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save booking settings"}
              </Button>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-border-subtle bg-surface-container/60 p-1">
            {TIME_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTimeTab(t.key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                  timeTab === t.key ? "bg-primary text-white" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-xs">
            <span className="material-symbols-outlined pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-base text-text-secondary">
              search
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, company…"
              className="w-full rounded-lg border border-border-subtle bg-surface-container-high py-2 pl-8 pr-3 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SOURCE_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setSourceTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                sourceTab === t.key
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border-subtle text-text-secondary hover:text-text-primary"
              }`}
            >
              <span className="material-symbols-outlined text-sm">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Meetings list */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <GlassCard className="!p-10 text-center">
            <span className="material-symbols-outlined text-4xl text-text-secondary/50">event_available</span>
            <p className="mt-2 text-text-secondary">No meetings match these filters.</p>
          </GlassCard>
        ) : (
          filtered.map((m) => {
            const status = STATUS_META[m.status] || STATUS_META.confirmed;
            const isPublic = m.createdBy === "invitee";
            const isCancelled = m.status === "cancelled";
            const isPast = new Date(m.startsAt).getTime() < nowTs;
            return (
              <GlassCard key={m.id} className={`!p-4 ${isCancelled ? "opacity-60" : ""}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-text-primary">{m.title}</h3>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                          isPublic
                            ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                            : "border-blue-500/30 bg-blue-500/10 text-blue-300"
                        }`}
                      >
                        <span className="material-symbols-outlined text-xs">{isPublic ? "public" : "person"}</span>
                        {isPublic ? "Public booking" : "Booked by you"}
                      </span>
                      {m.lead && (
                        <Link
                          href={`/leads/${m.lead.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <span className="material-symbols-outlined text-xs">contact_page</span>
                          Lead{m.lead.company ? ` · ${m.lead.company}` : ""}
                        </Link>
                      )}
                    </div>
                    <p className="text-sm text-text-secondary">
                      {fmtWhen(m.startsAt, m.endsAt)}
                      {!isCancelled && <span className="ml-2 text-xs text-text-secondary/70">({relWhen(m.startsAt)})</span>}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {m.inviteeName} · {m.inviteeEmail}
                      {m.location ? <span className="ml-2">· {m.location}</span> : null}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <a href={`mailto:${m.inviteeEmail}`} title="Email invitee">
                      <Button variant="secondary" size="sm"><span className="material-symbols-outlined text-base">mail</span></Button>
                    </a>
                    {!isCancelled && (
                      <a href={`/api/meetings/${m.id}/ics`} title="Add to calendar">
                        <Button variant="secondary" size="sm"><span className="material-symbols-outlined text-base">calendar_add_on</span></Button>
                      </a>
                    )}
                    {!isCancelled && !isPast && (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => openReschedule(m)}>Reschedule</Button>
                        <Button variant="secondary" size="sm" onClick={() => cancelMeeting(m.id)}>Cancel</Button>
                      </>
                    )}
                  </div>
                </div>
              </GlassCard>
            );
          })
        )}
      </div>

      {/* Reschedule modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => !rescheduling && setEditing(null)}
        >
          <GlassCard className="w-full max-w-md space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Reschedule meeting</h2>
              <p className="mt-1 truncate text-xs text-text-secondary">
                {editing.title} · {editing.inviteeName} ({editing.inviteeEmail})
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-text-secondary">New start time</label>
              <input
                type="datetime-local"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className={inputClass}
              />
              <p className="text-xs text-text-secondary">
                The meeting keeps its original length. Both you and {editing.inviteeName} will get an updated invite.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditing(null)} disabled={rescheduling}>
                Cancel
              </Button>
              <Button size="sm" onClick={submitReschedule} disabled={rescheduling || !editStart}>
                {rescheduling ? "Saving…" : "Reschedule"}
              </Button>
            </div>
          </GlassCard>
        </div>
      )}

      {showNewMeeting && (
        <NewMeetingModal
          onClose={() => setShowNewMeeting(false)}
          onCreated={() => {
            setToast({ message: "Meeting scheduled", variant: "success", icon: "check_circle" });
            load();
          }}
        />
      )}

      {toast && <Toast message={toast.message} variant={toast.variant} icon={toast.icon} onClose={() => setToast(null)} />}
    </div>
  );
}
