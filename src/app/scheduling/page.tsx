"use client";

import { useEffect, useState, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";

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
  lead?: { id: string; name: string; company: string | null } | null;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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

  const load = useCallback(async () => {
    try {
      const [pRes, mRes] = await Promise.all([
        fetch("/api/booking-profile"),
        fetch("/api/meetings?scope=upcoming"),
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
      setMeetings((m) => m.filter((x) => x.id !== id));
      setToast({ message: "Meeting cancelled", variant: "success", icon: "check_circle" });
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
      // Preserve the original duration.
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
        list
          .map((x) => (x.id === editing.id ? { ...x, startsAt: json.meeting.startsAt, endsAt: json.meeting.endsAt } : x))
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
      );
      setEditing(null);
      setToast({ message: "Meeting rescheduled — everyone notified", variant: "success", icon: "check_circle" });
    } finally {
      setRescheduling(false);
    }
  }

  const publicUrl = profile ? `${typeof window !== "undefined" ? window.location.origin : ""}/book/${profile.slug}` : "";

  if (loading) {
    return <div className="p-6 text-secondary-light">Loading scheduling…</div>;
  }
  if (!profile) {
    return <div className="p-6 text-secondary-light">Could not load your booking profile.</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Scheduling</h1>
        <p className="mt-1 text-sm text-secondary-light">
          Share your booking link so leads can pick a time. Meetings you create yourself cost credits once your subscription lapses; leads booking themselves is always free.
        </p>
      </div>

      {/* Public link */}
      <GlassCard className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-primary">Your booking link</h2>
            <p className="mt-1 truncate text-sm text-secondary-light">{publicUrl}</p>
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
        <h2 className="text-sm font-semibold text-primary">Booking page</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-secondary-light">Title</span>
            <input
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-primary"
              value={profile.title}
              onChange={(e) => setProfile({ ...profile, title: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-secondary-light">Link slug</span>
            <input
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-primary"
              value={profile.slug}
              onChange={(e) => setProfile({ ...profile, slug: e.target.value })}
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-secondary-light">Description</span>
            <textarea
              rows={2}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-primary"
              value={profile.description || ""}
              onChange={(e) => setProfile({ ...profile, description: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-secondary-light">Meeting length (minutes)</span>
            <input
              type="number"
              min={5}
              max={480}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-primary"
              value={profile.slotMinutes}
              onChange={(e) => setProfile({ ...profile, slotMinutes: Number(e.target.value) })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-secondary-light">Buffer between meetings (minutes)</span>
            <input
              type="number"
              min={0}
              max={240}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-primary"
              value={profile.bufferMinutes}
              onChange={(e) => setProfile({ ...profile, bufferMinutes: Number(e.target.value) })}
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-secondary-light">
          <input
            type="checkbox"
            checked={profile.isActive}
            onChange={(e) => setProfile({ ...profile, isActive: e.target.checked })}
          />
          Accept new bookings
        </label>
        <p className="text-xs text-secondary-light">
          Availability times are interpreted in {profile.timezone}.
        </p>
      </GlassCard>

      {/* Weekly availability */}
      <GlassCard className="space-y-3 p-5">
        <h2 className="text-sm font-semibold text-primary">Weekly availability</h2>
        {DAYS.map((dayName, dayIdx) => {
          const dayRules = rules.map((r, i) => ({ r, i })).filter(({ r }) => r.day === dayIdx);
          return (
            <div key={dayIdx} className="flex flex-wrap items-center gap-2 border-b border-white/5 py-2">
              <span className="w-24 text-sm text-primary">{dayName}</span>
              {dayRules.length === 0 && <span className="text-xs text-secondary-light">Unavailable</span>}
              {dayRules.map(({ r, i }) => (
                <div key={i} className="flex items-center gap-1">
                  <input
                    type="time"
                    value={r.start}
                    onChange={(e) => updateRule(i, { start: e.target.value })}
                    className="rounded border border-white/10 bg-black/20 px-2 py-1 text-sm text-primary"
                  />
                  <span className="text-secondary-light">–</span>
                  <input
                    type="time"
                    value={r.end}
                    onChange={(e) => updateRule(i, { end: e.target.value })}
                    className="rounded border border-white/10 bg-black/20 px-2 py-1 text-sm text-primary"
                  />
                  <button
                    onClick={() => removeRule(i)}
                    className="ml-1 text-secondary-light hover:text-red-400"
                    aria-label="Remove time range"
                  >
                    <span className="material-symbols-rounded text-base">close</span>
                  </button>
                </div>
              ))}
              <button
                onClick={() => addRule(dayIdx)}
                className="text-xs font-medium text-secondary-light hover:text-primary"
              >
                + Add time
              </button>
            </div>
          );
        })}
      </GlassCard>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>

      {/* Upcoming meetings */}
      <GlassCard className="space-y-3 p-5">
        <h2 className="text-sm font-semibold text-primary">Upcoming meetings</h2>
        {meetings.length === 0 && (
          <p className="text-sm text-secondary-light">No upcoming meetings yet.</p>
        )}
        {meetings.map((m) => (
          <div key={m.id} className="flex items-center justify-between border-b border-white/5 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-primary">{m.title}</p>
              <p className="truncate text-xs text-secondary-light">
                {new Date(m.startsAt).toLocaleString()} · {m.inviteeName} ({m.inviteeEmail})
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" onClick={() => openReschedule(m)}>
                Reschedule
              </Button>
              <Button variant="secondary" size="sm" onClick={() => cancelMeeting(m.id)}>
                Cancel
              </Button>
            </div>
          </div>
        ))}
      </GlassCard>

      {/* Reschedule modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => !rescheduling && setEditing(null)}
        >
          <GlassCard className="w-full max-w-md space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            <div>
              <h2 className="text-sm font-semibold text-primary">Reschedule meeting</h2>
              <p className="mt-1 truncate text-xs text-secondary-light">
                {editing.title} · {editing.inviteeName} ({editing.inviteeEmail})
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-secondary-light">New start time</label>
              <input
                type="datetime-local"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-primary"
              />
              <p className="text-xs text-secondary-light">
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

      {toast && <Toast message={toast.message} variant={toast.variant} icon={toast.icon} onClose={() => setToast(null)} />}
    </div>
  );
}
