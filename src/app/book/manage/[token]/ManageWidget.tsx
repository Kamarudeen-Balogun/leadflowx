"use client";

import { useEffect, useMemo, useState } from "react";

interface Slot {
  start: string;
  end: string;
}
interface DaySlots {
  date: string;
  slots: Slot[];
}
interface MeetingInfo {
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  notes: string | null;
  inviteeName: string;
  status: string;
  bookingCode: string | null;
}

export function ManageWidget({ token, accentColor }: { token: string; accentColor: string }) {
  const [loading, setLoading] = useState(true);
  const [meeting, setMeeting] = useState<MeetingInfo | null>(null);
  const [days, setDays] = useState<DaySlots[]>([]);
  const [canReschedule, setCanReschedule] = useState(false);
  const [mode, setMode] = useState<"view" | "reschedule">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"cancelled" | "rescheduled" | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const viewerTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/book/manage/${token}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "This booking could not be found.");
      } else {
        setMeeting(json.meeting);
        setDays(json.days || []);
        setCanReschedule(!!json.canReschedule);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  function fmtDateTime(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: viewerTz,
    }).format(new Date(iso));
  }

  function fmtDayHeading(dateStr: string): string {
    const d = new Date(`${dateStr}T12:00:00Z`);
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: viewerTz,
    }).format(d);
  }

  function fmtSlot(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: viewerTz,
    }).format(new Date(iso));
  }

  async function cancel() {
    setConfirmingCancel(false);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/book/manage/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setError(json.error || "Could not cancel. Please try again.");
      else setDone("cancelled");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function reschedule(slot: Slot) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/book/manage/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reschedule", startsAt: slot.start }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not reschedule. Please pick another time.");
      } else {
        setDone("rescheduled");
        await load();
        setMode("view");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="lfx-capture-card rounded-xl p-6 text-center">
        <p className="lfx-capture-subtext text-sm">Loading your booking…</p>
      </div>
    );
  }

  if (error && !meeting) {
    return (
      <div className="lfx-capture-card rounded-xl p-6 text-center">
        <p className="lfx-capture-title text-sm font-semibold">Booking not found</p>
        <p className="lfx-capture-subtext mt-2 text-sm">{error}</p>
      </div>
    );
  }

  if (!meeting) return null;

  const isCancelled = meeting.status === "cancelled" || done === "cancelled";

  // Reschedule slot picker.
  if (mode === "reschedule" && !isCancelled) {
    return (
      <div className="lfx-capture-card rounded-xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="lfx-capture-title text-sm font-semibold">Pick a new time</h2>
          <button
            type="button"
            onClick={() => setMode("view")}
            className="lfx-capture-subtext text-xs underline-offset-2 hover:underline"
          >
            Back
          </button>
        </div>
        {error && <p className="mb-3 text-center text-xs text-red-400">{error}</p>}
        {days.length === 0 ? (
          <p className="lfx-capture-subtext text-center text-sm">No open times right now. Please check back later.</p>
        ) : (
          <div className="max-h-[420px] space-y-5 overflow-y-auto pr-1">
            {days.map((day) => (
              <div key={day.date}>
                <h3 className="lfx-capture-title mb-2 text-sm font-semibold">{fmtDayHeading(day.date)}</h3>
                <div className="grid grid-cols-3 gap-2">
                  {day.slots.map((slot) => (
                    <button
                      key={slot.start}
                      type="button"
                      disabled={busy}
                      onClick={() => reschedule(slot)}
                      className="rounded-lg border py-2 text-sm font-medium transition-colors hover:text-white disabled:opacity-50"
                      style={{ borderColor: accentColor, color: accentColor }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = accentColor)}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                    >
                      {fmtSlot(slot.start)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Default view: details + actions.
  return (
    <div className="lfx-capture-card rounded-xl p-6">
      {done === "rescheduled" && (
        <p className="mb-4 rounded-lg bg-emerald-500/10 px-3 py-2 text-center text-xs text-emerald-400">
          Your meeting has been rescheduled. A confirmation is on the way.
        </p>
      )}
      {isCancelled ? (
        <div className="text-center">
          <h2 className="lfx-capture-title text-lg font-semibold">Meeting cancelled</h2>
          <p className="lfx-capture-subtext mt-2 text-sm">
            {meeting.title} — {fmtDateTime(meeting.startsAt)}
          </p>
          <p className="lfx-capture-subtext mt-3 text-xs">A cancellation confirmation has been sent.</p>
        </div>
      ) : (
        <>
          <h2 className="lfx-capture-title text-lg font-semibold">{meeting.title}</h2>
          <div className="lfx-capture-subtext mt-3 space-y-1 text-sm">
            <p>{fmtDateTime(meeting.startsAt)}</p>
            {meeting.location && <p>Where: {meeting.location}</p>}
            {meeting.bookingCode && (
              <p className="text-xs">
                Booking code: <span className="font-semibold tracking-widest">{meeting.bookingCode}</span>
              </p>
            )}
          </div>

          {error && <p className="mt-3 text-center text-xs text-red-400">{error}</p>}

          {confirmingCancel ? (
            <div className="mt-6 rounded-lg border border-red-500/40 bg-red-500/5 p-4">
              <p className="lfx-capture-subtext text-center text-sm">
                Cancel this meeting? This can&apos;t be undone.
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingCancel(false)}
                  className="flex-1 rounded-lg border border-white/15 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 lfx-capture-subtext"
                >
                  Keep meeting
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancel}
                  className="flex-1 rounded-lg bg-red-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                >
                  {busy ? "Cancelling…" : "Yes, cancel"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {canReschedule && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setMode("reschedule");
                  }}
                  className="flex-1 rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: accentColor }}
                >
                  Reschedule
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setConfirmingCancel(true);
                }}
                className="flex-1 rounded-lg border border-red-500/40 py-2.5 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
              >
                Cancel meeting
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
