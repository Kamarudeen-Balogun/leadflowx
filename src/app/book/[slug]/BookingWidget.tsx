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
  hasAvailability: boolean;
}

const inputClass =
  "lfx-capture-input w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 transition-all duration-200";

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
  const [selected, setSelected] = useState<Slot | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmed, setConfirmed] = useState<{ start: string; meetingId: string } | null>(null);

  // The viewer's own timezone drives all slot labels so times aren't ambiguous.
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
        const res = await fetch(`/api/book/${slug}?days=21`);
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error || "This booking page is not available.");
          setStatus("error");
        } else {
          setProfile(json.profile);
          setDays(json.days || []);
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
    return () => {
      active = false;
    };
  }, [slug]);

  function fmtDayHeading(dateStr: string): string {
    const d = new Date(`${dateStr}T12:00:00Z`);
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  }

  function fmtSlot(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: viewerTz,
    }).format(new Date(iso));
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

  // Step 1: pick a slot.
  return (
    <div className="lfx-capture-card rounded-xl p-6">
      <p className="lfx-capture-subtext mb-4 text-center text-xs">
        Times shown in your timezone ({viewerTz}). Each meeting is {profile.slotMinutes} minutes.
      </p>
      <div className="max-h-[420px] space-y-5 overflow-y-auto pr-1">
        {days.map((day) => (
          <div key={day.date}>
            <h3 className="lfx-capture-title mb-2 text-sm font-semibold">{fmtDayHeading(day.date)}</h3>
            <div className="grid grid-cols-3 gap-2">
              {day.slots.map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  onClick={() => {
                    setSelected(slot);
                    setStatus("idle");
                  }}
                  className="rounded-lg border py-2 text-sm font-medium transition-colors hover:text-white"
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
    </div>
  );
}
