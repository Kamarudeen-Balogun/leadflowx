"use client";

import { useState } from "react";
import { Button } from "./Button";

interface ScheduleMeetingModalProps {
  lead: {
    id: string;
    name: string;
    email: string;
  };
  onClose: () => void;
}

export function ScheduleMeetingModal({ lead, onClose }: ScheduleMeetingModalProps) {
  const [title, setTitle] = useState(`Meeting with ${lead.name}`);
  const [startsAt, setStartsAt] = useState("");
  const [duration, setDuration] = useState(30);
  const [meetingType, setMeetingType] = useState<"video" | "in_person" | "phone">("video");
  const [meetLink, setMeetLink] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startsAt) {
      setError("Please select a date and time");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const start = new Date(startsAt);
      const end = new Date(start.getTime() + duration * 60000);

      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: lead.id,
          title,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          meetingType,
          meetLink: meetingType === "video" && meetLink.trim() ? meetLink.trim() : undefined,
          location: meetingType !== "video" && location.trim() ? location.trim() : undefined,
          notes: notes || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to schedule meeting");
      }

      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // Get min datetime (now + 5 minutes)
  const minDateTime = new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-bg-card border border-border rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-bg-card border-b border-border px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">Schedule Meeting</h2>
          <button
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary transition-colors"
            title="Close"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Invitee info (read-only display) */}
          <div className="bg-bg-deep/50 rounded-lg p-3 border border-border/50">
            <p className="text-xs text-text-secondary mb-1">Meeting with</p>
            <p className="text-sm font-medium text-text-primary">{lead.name}</p>
            <p className="text-xs text-text-secondary">{lead.email}</p>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Meeting Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>

          {/* Date & Time */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Date & Time
            </label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              min={minDateTime}
              className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Duration (minutes)
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>1 hour</option>
              <option value={90}>1.5 hours</option>
              <option value={120}>2 hours</option>
            </select>
          </div>

          {/* Meeting type */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Meeting type
            </label>
            <div className="flex gap-1 rounded-lg border border-border p-1">
              {([
                { key: "video", label: "Video", icon: "videocam" },
                { key: "in_person", label: "In person", icon: "place" },
                { key: "phone", label: "Phone", icon: "call" },
              ] as const).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setMeetingType(t.key)}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition-all ${
                    meetingType === t.key ? "bg-primary text-white" : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Where — depends on the meeting type */}
          {meetingType === "video" ? (
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Video link (optional)
              </label>
              <input
                type="url"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                placeholder="Paste Zoom / Teams / Meet link…"
                className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="mt-1 text-xs text-text-muted">
                Leave blank to auto-generate a Google Meet link (when your calendar is connected).
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                {meetingType === "phone" ? "Phone number" : "Address"}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={meetingType === "phone" ? "e.g. +1 555 123 4567" : "e.g. 123 Main St, or office name"}
                className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, preparation notes, etc."
              rows={3}
              className="w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={saving}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              className="flex-1"
            >
              {saving ? "Scheduling..." : "Schedule Meeting"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
