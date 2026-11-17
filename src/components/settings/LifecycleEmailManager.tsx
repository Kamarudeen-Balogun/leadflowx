"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";

// ─── Admin: Lifecycle Email Manager ──────────────────────────────────────────
// Platform admins edit the product's own lifecycle/marketing emails. Each
// segment can have multiple active VARIANTS that rotate per user, so recipients
// don't get identical copy every time. When a segment has no active variant, the
// sender falls back to the hardcoded default in src/lib/email-service.ts.

interface SegmentInfo {
  segment: string;
  label: string;
  description: string;
}

interface Variant {
  id: string;
  segment: string;
  label: string;
  subject: string;
  body: string;
  isActive: boolean;
  weight: number;
}

const TOKENS = ["{{name}}", "{{leadsCreated}}", "{{daysSinceSignup}}"];

const BLANK: Omit<Variant, "id"> = {
  segment: "",
  label: "",
  subject: "",
  body: "",
  isActive: true,
  weight: 1,
};

const inputClass =
  "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/20 transition-all";

export function LifecycleEmailManager({
  showToast,
}: {
  showToast: (msg: string, variant: "success" | "info", icon: string) => void;
}) {
  const [segments, setSegments] = useState<SegmentInfo[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<Variant | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [globalEnabled, setGlobalEnabled] = useState(false);
  const [pausedSegments, setPausedSegments] = useState<string[]>([]);
  const [savingControls, setSavingControls] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/flow/lifecycle-emails");
      if (!res.ok) {
        showToast("Failed to load lifecycle emails", "info", "error");
        return;
      }
      const data = await res.json();
      setSegments(data.segments || []);
      setVariants(data.variants || []);
      setGlobalEnabled(data.controls?.globalEnabled ?? false);
      setPausedSegments(data.controls?.pausedSegments ?? []);
    } catch {
      showToast("Failed to load lifecycle emails", "info", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const variantsFor = (segment: string) => variants.filter((v) => v.segment === segment);

  const startCreate = (segment: string) => {
    setEditing({ ...BLANK, id: "", segment } as Variant);
    setPreview(null);
  };

  const startEdit = (v: Variant) => {
    setEditing({ ...v });
    setPreview(null);
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.subject.trim() || !editing.body.trim()) {
      showToast("Subject and body are required", "info", "error");
      return;
    }
    setSaving(true);
    try {
      const isNew = !editing.id;
      const res = await fetch("/api/flow/lifecycle-emails", {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id || undefined,
          segment: editing.segment,
          label: editing.label || `${editing.segment} variant`,
          subject: editing.subject,
          body: editing.body,
          weight: editing.weight,
          isActive: editing.isActive,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to save", "info", "error");
        return;
      }
      showToast(isNew ? "Variant created" : "Variant saved", "success", "check_circle");
      setEditing(null);
      setPreview(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/flow/lifecycle-emails?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Variant deleted", "success", "check_circle");
      await load();
    } else {
      showToast("Failed to delete", "info", "error");
    }
  };

  const toggleActive = async (v: Variant) => {
    const res = await fetch("/api/flow/lifecycle-emails", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: v.id, isActive: !v.isActive }),
    });
    if (res.ok) await load();
    else showToast("Failed to update", "info", "error");
  };

  // Persist a change to the platform controls (master switch / paused segments).
  const patchControls = async (patch: {
    globalEnabled?: boolean;
    pausedSegments?: string[];
  }): Promise<boolean> => {
    setSavingControls(true);
    try {
      const res = await fetch("/api/flow/lifecycle-emails", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        showToast("Failed to update", "info", "error");
        return false;
      }
      const data = await res.json();
      setGlobalEnabled(data.controls?.globalEnabled ?? false);
      setPausedSegments(data.controls?.pausedSegments ?? []);
      return true;
    } catch {
      showToast("Failed to update", "info", "error");
      return false;
    } finally {
      setSavingControls(false);
    }
  };

  const toggleGlobal = async (enabled: boolean) => {
    const ok = await patchControls({ globalEnabled: enabled });
    if (ok) {
      showToast(
        enabled ? "Automated follow-ups resumed" : "Automated follow-ups paused",
        "success",
        enabled ? "check_circle" : "notifications_off",
      );
    }
  };

  const setSegmentPaused = async (segment: string, paused: boolean) => {
    const next = paused
      ? Array.from(new Set([...pausedSegments, segment]))
      : pausedSegments.filter((s) => s !== segment);
    const ok = await patchControls({ pausedSegments: next });
    if (ok) showToast(paused ? "Segment paused" : "Segment resumed", "success", "check_circle");
  };

  const doPreview = async () => {
    if (!editing) return;
    const res = await fetch("/api/flow/lifecycle-emails/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: editing.subject, body: editing.body, action: "preview" }),
    });
    if (res.ok) {
      const data = await res.json();
      setPreview(data.html);
    } else {
      showToast("Preview failed", "info", "error");
    }
  };

  const sendTest = async () => {
    if (!editing) return;
    const res = await fetch("/api/flow/lifecycle-emails/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: editing.subject,
        body: editing.body,
        action: "send",
        toEmail: testEmail.trim() || undefined,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      showToast(`Test sent to ${data.sentTo}`, "success", "check_circle");
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || "Test send failed", "info", "error");
    }
  };

  const generateWithAI = async () => {
    if (!editing) return;
    if (!aiPrompt.trim()) {
      showToast("Describe the email you want first", "info", "info");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/flow/lifecycle-emails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, segment: editing.segment }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.subject || !data.body) {
        showToast(data.error || "Generation failed", "info", "error");
        return;
      }
      setEditing({ ...editing, subject: data.subject, body: data.body });
      setPreview(null);
      showToast("Draft generated — review before saving", "success", "check_circle");
    } catch {
      showToast("Generation failed", "info", "error");
    } finally {
      setGenerating(false);
    }
  };

  const insertToken = (token: string) => {
    if (!editing) return;
    setEditing({ ...editing, body: editing.body + token });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="material-symbols-outlined text-3xl text-secondary animate-spin-slow">
          progress_activity
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <GlassCard>
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined text-primary text-xl">mark_email_read</span>
          <div>
            <h3 className="text-sm font-semibold text-text-primary">Lifecycle Emails</h3>
            <p className="text-xs text-text-secondary mt-1">
              Edit the platform&apos;s automated emails. Add multiple variants per type and they
              rotate per user, so no one receives the same copy every time. Types with no active
              variant use the built-in default.
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Master switch — a true off-switch for ALL lifecycle email at once. */}
      <GlassCard>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`material-symbols-outlined text-xl ${
                globalEnabled ? "text-primary" : "text-red-400"
              }`}
            >
              {globalEnabled ? "campaign" : "notifications_off"}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-text-primary">
                Automated follow-ups {globalEnabled ? "enabled" : "paused"}
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                {globalEnabled
                  ? "Lifecycle nudges, weekly digests, and subscription ending/ended reminders send on their normal schedules. Welcome and OTP/security emails are always unaffected."
                  : "Lifecycle nudges, weekly digests, and subscription ending/ended reminders are paused platform-wide. Welcome and OTP/security emails continue to send."}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <Toggle enabled={globalEnabled} onChange={toggleGlobal} loading={savingControls} />
          </div>
        </div>
      </GlassCard>

      {!globalEnabled && (
        <div className="flex items-center gap-2 rounded-lg border border-red-400/30 bg-red-400/[0.06] px-3 py-2.5">
          <span className="material-symbols-outlined text-base text-red-400">pause_circle</span>
          <p className="text-xs text-red-300">
            Everything below is paused by the master switch. Per-segment settings are preserved and
            resume where you left them once you turn marketing emails back on.
          </p>
        </div>
      )}

      {segments.map((seg) => {
        const segVariants = variantsFor(seg.segment);
        const activeCount = segVariants.filter((v) => v.isActive).length;
        const isOpen = expanded === seg.segment;
        const isPaused = pausedSegments.includes(seg.segment);
        return (
          <GlassCard key={seg.segment} className={isPaused ? "opacity-70" : ""}>
            <div className="flex items-center justify-between gap-3">
              <button
                className="flex-1 flex items-center justify-between text-left min-w-0"
                onClick={() => setExpanded(isOpen ? null : seg.segment)}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-text-primary">{seg.label}</span>
                    {isPaused ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-400/15 text-red-300 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[12px]">pause</span>
                        Paused
                      </span>
                    ) : (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full ${
                          activeCount > 0
                            ? "bg-primary/15 text-primary"
                            : "bg-surface-container text-text-secondary"
                        }`}
                      >
                        {activeCount > 0
                          ? `${activeCount} active variant${activeCount > 1 ? "s" : ""}`
                          : "default"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary mt-1">{seg.description}</p>
                </div>
                <span className="material-symbols-outlined text-text-secondary ml-2 shrink-0">
                  {isOpen ? "expand_less" : "expand_more"}
                </span>
              </button>
              <div className="flex items-center gap-2 shrink-0 pl-1">
                <span className="text-[10px] text-text-secondary hidden sm:inline">
                  {isPaused ? "Paused" : "Live"}
                </span>
                <Toggle
                  enabled={!isPaused}
                  onChange={(live) => setSegmentPaused(seg.segment, !live)}
                  loading={savingControls}
                />
              </div>
            </div>

            {isOpen && (
              <div className="mt-4 space-y-3 border-t border-border-subtle pt-4">
                {segVariants.length === 0 && (
                  <p className="text-xs text-text-secondary">
                    No custom variants. The built-in default is used for this email.
                  </p>
                )}
                {segVariants.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 bg-bg-deep/50 rounded-lg px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-text-primary truncate">{v.label}</span>
                        <span className="text-[10px] text-text-secondary">w:{v.weight}</span>
                      </div>
                      <p className="text-xs text-text-secondary truncate">{v.subject}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Toggle enabled={v.isActive} onChange={() => toggleActive(v)} />
                      <button
                        className="text-text-secondary hover:text-text-primary"
                        onClick={() => startEdit(v)}
                        aria-label="Edit variant"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                      <button
                        className="text-red-400 hover:text-red-300"
                        onClick={() => remove(v.id)}
                        aria-label="Delete variant"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={() => startCreate(seg.segment)}>
                  <span className="material-symbols-outlined text-sm mr-1">add</span>
                  Add variant
                </Button>
              </div>
            )}
          </GlassCard>
        );
      })}

      {/* Editor modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-surface-container border border-border-subtle rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-text-primary">
                {editing.id ? "Edit variant" : "New variant"} —{" "}
                {segments.find((s) => s.segment === editing.segment)?.label || editing.segment}
              </h3>
              <button
                onClick={() => {
                  setEditing(null);
                  setPreview(null);
                }}
                aria-label="Close"
                className="text-text-secondary hover:text-text-primary"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-text-secondary">Variant name</label>
                <input
                  className={inputClass}
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  placeholder="e.g. Friendly nudge"
                />
              </div>
              <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3">
                <label className="text-xs font-medium text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">auto_awesome</span>
                  Write with AI
                </label>
                <p className="text-[10px] text-text-secondary mt-0.5 mb-2">
                  Describe the email you want and AI drafts the subject + body for you.
                </p>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="e.g. A warm nudge for users who haven't logged in for 2 weeks"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") generateWithAI();
                    }}
                  />
                  <Button variant="secondary" size="sm" onClick={generateWithAI} disabled={generating}>
                    {generating ? "Writing..." : "Generate"}
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs text-text-secondary">Subject</label>
                <input
                  className={inputClass}
                  value={editing.subject}
                  onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
                  placeholder="e.g. We miss you, {{name}}"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs text-text-secondary">Body (HTML)</label>
                  <div className="flex gap-1">
                    {TOKENS.map((t) => (
                      <button
                        key={t}
                        onClick={() => insertToken(t)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  className={`${inputClass} font-mono text-xs`}
                  rows={10}
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  placeholder="<tr><td><h1>Hi {{name}}</h1><p>...</p></td></tr>"
                />
                <p className="text-[10px] text-text-secondary mt-1">
                  Inner HTML — it&apos;s wrapped in the branded layout automatically. Available
                  variables: {TOKENS.join(", ")}.
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-text-secondary">Weight</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    className="w-16 bg-bg-deep border border-border-subtle rounded-lg px-2 py-1.5 text-sm text-text-primary"
                    value={editing.weight}
                    onChange={(e) =>
                      setEditing({ ...editing, weight: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-text-secondary">Active</label>
                  <Toggle
                    enabled={editing.isActive}
                    onChange={(c) => setEditing({ ...editing, isActive: c })}
                  />
                </div>
              </div>

              {preview && (
                <div className="border border-border-subtle rounded-lg overflow-hidden">
                  <div className="text-[10px] text-text-secondary px-3 py-1.5 bg-bg-deep">Preview</div>
                  <iframe
                    title="Email preview"
                    srcDoc={preview}
                    className="w-full h-72 bg-white"
                    sandbox=""
                  />
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="email"
                className={`${inputClass} sm:max-w-xs`}
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Send test to… (defaults to you)"
              />
              <Button variant="secondary" size="sm" onClick={sendTest}>
                <span className="material-symbols-outlined text-sm mr-1">send</span>
                Send test
              </Button>
            </div>

            <div className="flex items-center justify-between gap-2 mt-5">
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={doPreview}>
                  <span className="material-symbols-outlined text-sm mr-1">visibility</span>
                  Preview
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setPreview(null);
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={save} disabled={saving}>
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
