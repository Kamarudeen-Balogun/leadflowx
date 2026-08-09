"use client";

import { useEffect, useState } from "react";
import { Button } from "./Button";

interface LeadRow {
  id: string;
  name: string;
  email: string;
  company: string | null;
}

interface NewMeetingModalProps {
  onClose: () => void;
  /** Called after a meeting is created so the parent can refresh its list. */
  onCreated: () => void;
}

type Mode = "lead" | "new";

/**
 * Book a meeting from inside the app without starting on a specific lead's page.
 * Supports either an existing lead (searchable) or an ad-hoc invitee. Posts to
 * the same /api/meetings endpoint the lead-page modal uses.
 */
export function NewMeetingModal({ onClose, onCreated }: NewMeetingModalProps) {
  const [mode, setMode] = useState<Mode>("lead");

  // Existing-lead picker
  const [leadQuery, setLeadQuery] = useState("");
  const [leadResults, setLeadResults] = useState<LeadRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedLead, setSelectedLead] = useState<LeadRow | null>(null);

  // Ad-hoc invitee
  const [inviteeName, setInviteeName] = useState("");
  const [inviteeEmail, setInviteeEmail] = useState("");

  // Meeting fields
  const [title, setTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [duration, setDuration] = useState(30);
  const [meetingType, setMeetingType] = useState<"video" | "in_person" | "phone">("video");
  const [meetLink, setMeetLink] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [minDateTime, setMinDateTime] = useState("");

  // Capture "now" after mount so render stays pure.
  useEffect(() => {
    setMinDateTime(new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16));
  }, []);

  // Debounced lead search.
  useEffect(() => {
    if (mode !== "lead") return;
    const q = leadQuery.trim();
    if (!q) {
      setLeadResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/leads?search=${encodeURIComponent(q)}&limit=8`);
        if (res.ok) {
          const data = await res.json();
          setLeadResults(Array.isArray(data) ? data : []);
        }
      } catch {
        /* ignore transient search errors */
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [leadQuery, mode]);

  function pickLead(lead: LeadRow) {
    setSelectedLead(lead);
    setLeadResults([]);
    setLeadQuery("");
    if (!titleTouched) setTitle(`Meeting with ${lead.name}`);
  }

  function pickInvitee(name: string) {
    setInviteeName(name);
    if (!titleTouched && name.trim()) setTitle(`Meeting with ${name.trim()}`);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startsAt) {
      setError("Please select a date and time");
      return;
    }
    if (mode === "lead" && !selectedLead) {
      setError("Please choose a lead");
      return;
    }
    if (mode === "new" && (!inviteeName.trim() || !inviteeEmail.trim())) {
      setError("Please enter the invitee's name and email");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const start = new Date(startsAt);
      const end = new Date(start.getTime() + duration * 60000);
      // For video the optional link goes in meetLink (blank ⇒ auto Google Meet);
      // for in-person/phone the address/number goes in location.
      const body: Record<string, unknown> = {
        title,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        meetingType,
        meetLink: meetingType === "video" && meetLink.trim() ? meetLink.trim() : undefined,
        location: meetingType !== "video" && location.trim() ? location.trim() : undefined,
        notes: notes || undefined,
      };
      if (mode === "lead" && selectedLead) {
        body.leadId = selectedLead.id;
      } else {
        body.inviteeName = inviteeName.trim();
        body.inviteeEmail = inviteeEmail.trim();
      }

      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to schedule meeting");
      }
      onCreated();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 bg-bg-deep border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-bg-card border border-border rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-bg-card border-b border-border px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">New meeting</h2>
          <button
            onClick={onClose}
            className="text-text-secondary hover:text-text-primary transition-colors"
            title="Close"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Who is this with? */}
          <div className="flex gap-1 rounded-lg border border-border p-1">
            <button
              type="button"
              onClick={() => setMode("lead")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                mode === "lead" ? "bg-primary text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Existing lead
            </button>
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                mode === "new" ? "bg-primary text-white" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              New person
            </button>
          </div>

          {mode === "lead" ? (
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Lead</label>
              {selectedLead ? (
                <div className="flex items-center justify-between bg-bg-deep/50 rounded-lg p-3 border border-border/50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary truncate">{selectedLead.name}</p>
                    <p className="text-xs text-text-secondary truncate">
                      {selectedLead.email}
                      {selectedLead.company ? ` · ${selectedLead.company}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLead(null)}
                    className="text-xs font-medium text-primary hover:underline shrink-0 ml-2"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <input
                    type="text"
                    value={leadQuery}
                    onChange={(e) => setLeadQuery(e.target.value)}
                    placeholder="Search name, email, or company…"
                    className={inputClass}
                  />
                  {(searching || leadResults.length > 0) && leadQuery.trim() && (
                    <div className="absolute z-10 mt-1 w-full rounded-lg border border-border bg-bg-card shadow-xl max-h-56 overflow-y-auto">
                      {searching && leadResults.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-text-secondary">Searching…</p>
                      ) : (
                        leadResults.map((lead) => (
                          <button
                            key={lead.id}
                            type="button"
                            onClick={() => pickLead(lead)}
                            className="block w-full text-left px-3 py-2 hover:bg-bg-deep/60 transition-colors"
                          >
                            <p className="text-sm text-text-primary truncate">{lead.name}</p>
                            <p className="text-xs text-text-secondary truncate">
                              {lead.email}
                              {lead.company ? ` · ${lead.company}` : ""}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">Invitee name</label>
                <input
                  type="text"
                  value={inviteeName}
                  onChange={(e) => pickInvitee(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text-primary mb-1.5">Invitee email</label>
                <input
                  type="email"
                  value={inviteeEmail}
                  onChange={(e) => setInviteeEmail(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Meeting title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleTouched(true);
              }}
              placeholder="Intro call, demo, etc."
              className={inputClass}
              required
            />
          </div>

          {/* Date & Time */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Date &amp; time</label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              min={minDateTime}
              className={inputClass}
              required
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className={inputClass}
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
            <label className="block text-sm font-medium text-text-primary mb-1.5">Meeting type</label>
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
              <label className="block text-sm font-medium text-text-primary mb-1.5">Video link (optional)</label>
              <input
                type="url"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                placeholder="Paste Zoom / Teams / Meet link…"
                className={inputClass}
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
                className={inputClass}
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, preparation notes, etc."
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving} className="flex-1">
              {saving ? "Scheduling…" : "Schedule meeting"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
