"use client";

import { useEffect, useMemo, useState } from "react";

interface Slot {
  start: string;
  end: string;
}
interface DaySlots {
  date: string; // YYYY-MM-DD
  slots: Slot[];
}
interface ProfileInfo {
  title: string;
  description: string | null;
  timezone: string;
  slotMinutes: number;
  meetingType?: string | null;
  meetingLocation?: string | null;
  hasAvailability: boolean;
}

const inputClass =
  "lfx-capture-input w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 transition-all duration-200";

function MiniCalendar({
  availableDates,
  selectedDate,
  onSelect,
  accentColor,
}: {
  availableDates: Set<string>;
  selectedDate: string | null;
  onSelect: (date: string) => void;
  accentColor: string;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [viewYear, setViewYear] = useState(today.getFullYear());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
    new Date(viewYear, viewMonth, 1)
  );

  const canGoPrev = viewYear > today.getFullYear() || (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  const prevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          disabled={!canGoPrev}
          className="w-8 h-8 flex items-center justify-center rounded-full lfx-capture-subtext hover:bg-black/5 disabled:opacity-30 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M10.354 3.354L5.707 8l4.647 4.646-.708.708L4.293 8l5.353-5.354.708.708z"/></svg>
        </button>
        <span className="lfx-capture-title text-sm font-semibold">{monthLabel}</span>
        <button
          type="button"
          onClick={nextMonth}
          className="w-8 h-8 flex items-center justify-center rounded-full lfx-capture-subtext hover:bg-black/5 transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M5.646 3.354L10.293 8l-4.647 4.646.708.708L11.707 8 6.354 2.646l-.708.708z"/></svg>
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <div key={d} className="lfx-capture-subtext text-center text-[10px] font-medium py-1">{d}</div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((day, i) => {
          if (day === null) return <div key={`e-${i}`} />;
          const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const isAvailable = availableDates.has(dateStr);
          const isSelected = selectedDate === dateStr;
          const isToday = viewYear === today.getFullYear() && viewMonth === today.getMonth() && day === today.getDate();

          return (
            <button
              key={dateStr}
              type="button"
              disabled={!isAvailable}
              onClick={() => onSelect(dateStr)}
              className={`relative w-full aspect-square flex items-center justify-center rounded-full text-sm font-medium transition-all duration-150 ${
                isSelected
                  ? "text-white shadow-md"
                  : isAvailable
                    ? "lfx-capture-title hover:bg-black/5 cursor-pointer"
                    : "lfx-capture-subtext opacity-30 cursor-default"
              }`}
              style={isSelected ? { backgroundColor: accentColor } : undefined}
            >
              {day}
              {isToday && !isSelected && (
                <span
                  className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                  style={{ backgroundColor: accentColor }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BookingWidget({
  slug,
  accentColor,
}: {
  slug: string;
  accentColor: string;
}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileInfo | null>(null);
  const [days, setDays] = useState<DaySlots[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmed, setConfirmed] = useState<{ start: string; meetingId: string } | null>(null);

  const viewerTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/book/${slug}?days=30`);
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error || "This booking page is not available.");
          setStatus("error");
        } else {
          setProfile(json.profile);
          setDays(json.days || []);
          // Auto-select the first available date
          if (json.days?.length > 0) {
            setSelectedDate(json.days[0].date);
          }
        }
      } catch {
        if (active) {
          setErrorMsg("Network error. Please try again.");
          setStatus("error");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [slug]);

  const availableDates = useMemo(() => new Set(days.map((d) => d.date)), [days]);

  const slotsForDate = useMemo(() => {
    if (!selectedDate) return [];
    return days.find((d) => d.date === selectedDate)?.slots || [];
  }, [days, selectedDate]);

  function fmtSlot(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: viewerTz,
    }).format(new Date(iso));
  }

  function fmtSelectedDate(dateStr: string): string {
    const d = new Date(`${dateStr}T12:00:00Z`);
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  }

  async function submitBooking(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setStatus("submitting");
    setErrorMsg("");

    const form = e.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement)?.value || "";
    const email = (form.elements.namedItem("email") as HTMLInputElement)?.value || "";
    const notes = (form.elements.namedItem("notes") as HTMLTextAreaElement)?.value || "";

    try {
      const res = await fetch(`/api/book/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, notes, startsAt: selected.start }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setErrorMsg(json.error || "Could not book that time. Please try another.");
        return;
      }
      setConfirmed({ start: selected.start, meetingId: json.meetingId });
      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMsg("Network error. Please try again.");
    }
  }

  if (loading) {
    return (
      <div className="lfx-capture-card rounded-xl p-8 text-center">
        <p className="lfx-capture-subtext text-sm">Loading available times…</p>
      </div>
    );
  }

  if (status === "success" && confirmed) {
    return (
      <div role="status" className="lfx-capture-card rounded-xl p-8 text-center">
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full text-2xl text-white"
          style={{ backgroundColor: accentColor }}
        >
          ✓
        </div>
        <h2 className="lfx-capture-title text-lg font-semibold">You&apos;re booked!</h2>
        <p className="lfx-capture-subtext mt-1 text-sm">
          {new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            timeZone: viewerTz,
          }).format(new Date(confirmed.start))}
        </p>
        <p className="lfx-capture-subtext mt-3 text-xs">
          A confirmation email is on its way. You can add the meeting to your calendar from there.
        </p>
        <a
          href={`/api/meetings/${confirmed.meetingId}/ics`}
          className="mt-4 inline-block text-sm font-medium hover:underline"
          style={{ color: accentColor }}
        >
          Add to calendar
        </a>
      </div>
    );
  }

  if (!profile?.hasAvailability || days.length === 0) {
    return (
      <div className="lfx-capture-card rounded-xl p-8 text-center">
        <h2 className="lfx-capture-title text-lg font-semibold">No times available</h2>
        <p className="lfx-capture-subtext mt-1 text-sm">
          This host isn&apos;t accepting bookings right now. Please check back later.
        </p>
      </div>
    );
  }

  // Step 2: details form for the chosen slot.
  if (selected) {
    return (
      <form
        onSubmit={submitBooking}
        className="lfx-capture-card space-y-4 rounded-xl p-6"
        style={{ ["--lfx-accent" as string]: accentColor }}
        noValidate
      >
        <div className="rounded-lg border border-black/10 bg-black/5 p-3 text-sm">
          <span className="lfx-capture-subtext">Selected time</span>
          <div className="lfx-capture-title font-semibold">
            {new Intl.DateTimeFormat("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZone: viewerTz,
            }).format(new Date(selected.start))}
          </div>
          {(() => {
            const mt = profile.meetingType || "video";
            const label =
              mt === "in_person"
                ? profile.meetingLocation
                  ? `In person · ${profile.meetingLocation}`
                  : "In person"
                : mt === "phone"
                  ? profile.meetingLocation
                    ? `Phone call · ${profile.meetingLocation}`
                    : "Phone call — we'll call you"
                  : "Video call — a join link will be emailed to you";
            return <div className="lfx-capture-subtext mt-1 text-xs">{label}</div>;
          })()}
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="mt-1 text-xs font-medium hover:underline"
            style={{ color: accentColor }}
          >
            Change time
          </button>
        </div>

        <div>
          <label htmlFor="bk-name" className="lfx-capture-title mb-1.5 block text-sm font-medium">
            Name
          </label>
          <input id="bk-name" name="name" type="text" className={inputClass} placeholder="Your name" />
        </div>
        <div>
          <label htmlFor="bk-email" className="lfx-capture-title mb-1.5 block text-sm font-medium">
            Email <span className="text-red-400">*</span>
          </label>
          <input id="bk-email" name="email" type="email" required className={inputClass} placeholder="you@example.com" />
        </div>
        <div>
          <label htmlFor="bk-notes" className="lfx-capture-title mb-1.5 block text-sm font-medium">
            Anything to share?
          </label>
          <textarea id="bk-notes" name="notes" rows={3} className={inputClass} placeholder="Optional" />
        </div>

        {status === "error" && (
          <p role="alert" className="text-sm text-red-400">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="min-h-[44px] w-full justify-center rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{ backgroundColor: accentColor }}
        >
          {status === "submitting" ? "Booking…" : "Confirm booking"}
        </button>
      </form>
    );
  }

  // Step 1: calendar date picker + time slots for the selected date.
  return (
    <div className="lfx-capture-card rounded-xl p-6">
      <p className="lfx-capture-subtext mb-4 text-center text-xs">
        Times shown in your timezone ({viewerTz}). Each meeting is {profile.slotMinutes} minutes.
      </p>

      {/* Calendar */}
      <MiniCalendar
        availableDates={availableDates}
        selectedDate={selectedDate}
        onSelect={setSelectedDate}
        accentColor={accentColor}
      />

      {/* Time slots for the selected date */}
      {selectedDate && slotsForDate.length > 0 && (
        <div className="mt-5">
          <h3 className="lfx-capture-title mb-3 text-sm font-semibold">{fmtSelectedDate(selectedDate)}</h3>
          <div className="grid grid-cols-3 gap-2 max-h-[200px] overflow-y-auto pr-1">
            {slotsForDate.map((slot) => (
              <button
                key={slot.start}
                type="button"
                onClick={() => {
                  setSelected(slot);
                  setStatus("idle");
                }}
                className="rounded-lg border py-2.5 text-sm font-medium transition-all duration-150 hover:text-white"
                style={{ borderColor: accentColor, color: accentColor }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = accentColor)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                {fmtSlot(slot.start)}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedDate && slotsForDate.length === 0 && (
        <p className="lfx-capture-subtext mt-5 text-center text-xs">No available times on this date.</p>
      )}

      {status === "error" && (
        <p role="alert" className="mt-3 text-center text-sm text-red-400">{errorMsg}</p>
      )}
    </div>
  );
}
