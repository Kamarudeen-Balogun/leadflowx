"use client";

import { useEffect, useState, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { Toggle } from "@/components/ui/Toggle";
import {
  ALLOWED_FIELDS,
  ALLOWED_FIELD_KEYS,
  REQUIRED_FIELD_KEY,
  DEFAULT_FIELDS,
  type FormField,
} from "@/lib/form-schema";

interface BuilderState {
  name: string;
  description: string;
  fields: FormField[];
  submitLabel: string;
  successMessage: string;
  accentColor: string;
  isActive: boolean;
  slug?: string;
}

const EMPTY: BuilderState = {
  name: "",
  description: "",
  fields: DEFAULT_FIELDS,
  submitLabel: "Submit",
  successMessage: "Thanks! We'll be in touch shortly.",
  accentColor: "#6366F1",
  isActive: true,
};

const inputClass =
  "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/40";

export default function FormBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();

  const [state, setState] = useState<BuilderState>(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    if (isNew) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/forms/${id}`);
      if (!res.ok) throw new Error("Form not found");
      const { form } = await res.json();
      setState({
        name: form.name,
        description: form.description || "",
        fields: form.fields,
        submitLabel: form.submitLabel,
        successMessage: form.successMessage,
        accentColor: form.accentColor,
        isActive: form.isActive,
        slug: form.slug,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load form");
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    load();
  }, [load]);

  // Fields not yet on the form — available to add.
  const availableKeys = ALLOWED_FIELD_KEYS.filter(
    (key) => !state.fields.some((f) => f.key === key),
  );

  function addField(key: string) {
    const def = ALLOWED_FIELDS[key];
    if (!def) return;
    setState((s) => ({
      ...s,
      fields: [
        ...s.fields,
        {
          key,
          label: def.label,
          type: def.type,
          required: key === REQUIRED_FIELD_KEY,
        },
      ],
    }));
  }

  function removeField(key: string) {
    if (key === REQUIRED_FIELD_KEY) return; // email is mandatory
    setState((s) => ({ ...s, fields: s.fields.filter((f) => f.key !== key) }));
  }

  function updateField(key: string, patch: Partial<FormField>) {
    setState((s) => ({
      ...s,
      fields: s.fields.map((f) => (f.key === key ? { ...f, ...patch } : f)),
    }));
  }

  function moveField(index: number, dir: -1 | 1) {
    setState((s) => {
      const next = [...s.fields];
      const target = index + dir;
      if (target < 0 || target >= next.length) return s;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...s, fields: next };
    });
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: state.name,
        description: state.description,
        fields: state.fields,
        submitLabel: state.submitLabel,
        successMessage: state.successMessage,
        accentColor: state.accentColor,
        isActive: state.isActive,
      };
      const res = await fetch(isNew ? "/api/forms" : `/api/forms/${id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to save form");
        return;
      }
      // Head back to the list; the new/updated form is visible there.
      router.push("/settings/lead-capture/forms");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-6">
        <GlassCard>
          <p className="text-sm text-text-secondary">Loading form...</p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      <div className="mb-6">
        <Link
          href="/settings/lead-capture/forms"
          className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary transition-colors mb-3"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Custom forms
        </Link>
        <h1 className="text-headline-xl font-bold tracking-tight">
          {isNew ? "New form" : "Edit form"}
        </h1>
      </div>

      <div className="space-y-6">
        {/* Basics */}
        <GlassCard>
          <h2 className="text-base font-semibold text-text-primary mb-3">Basics</h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                Form name <span className="text-red-400">*</span>
              </label>
              <input
                value={state.name}
                onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))}
                className={inputClass}
                placeholder="e.g. Summer Event Signup"
                maxLength={80}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                Description
              </label>
              <textarea
                value={state.description}
                onChange={(e) => setState((s) => ({ ...s, description: e.target.value }))}
                className={inputClass}
                rows={2}
                placeholder="Shown under the form title"
                maxLength={300}
              />
            </div>
            {!isNew && state.slug && (
              <p className="text-xs text-text-secondary">
                Public link: <span className="font-mono">/f/{state.slug}</span>
              </p>
            )}
          </div>
        </GlassCard>

        {/* Fields */}
        <GlassCard>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-text-primary">Fields</h2>
            <span className="text-xs text-text-secondary">{state.fields.length}/15</span>
          </div>

          <div className="space-y-3">
            {state.fields.map((field, index) => (
              <div
                key={field.key}
                className="rounded-lg border border-border-subtle bg-bg-deep/50 p-3"
              >
                <div className="flex items-center gap-2">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => moveField(index, -1)}
                      disabled={index === 0}
                      className="text-text-secondary hover:text-text-primary disabled:opacity-30 leading-none"
                      aria-label="Move up"
                    >
                      <span className="material-symbols-outlined text-base">expand_less</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => moveField(index, 1)}
                      disabled={index === state.fields.length - 1}
                      className="text-text-secondary hover:text-text-primary disabled:opacity-30 leading-none"
                      aria-label="Move down"
                    >
                      <span className="material-symbols-outlined text-base">expand_more</span>
                    </button>
                  </div>
                  <div className="flex-1">
                    <input
                      value={field.label}
                      onChange={(e) => updateField(field.key, { label: e.target.value })}
                      className={inputClass}
                      maxLength={60}
                      aria-label={`${field.key} label`}
                    />
                    <p className="mt-1 text-xs text-text-secondary">
                      Type: {ALLOWED_FIELDS[field.key]?.type} · key:{" "}
                      <span className="font-mono">{field.key}</span>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Toggle
                      enabled={field.required || field.key === REQUIRED_FIELD_KEY}
                      // Email is always required (the pipeline rejects leads
                      // without one), so its toggle is locked on.
                      onChange={(v) =>
                        field.key !== REQUIRED_FIELD_KEY &&
                        updateField(field.key, { required: v })
                      }
                      label="Required"
                    />
                    {field.key !== REQUIRED_FIELD_KEY && (
                      <button
                        type="button"
                        onClick={() => removeField(field.key)}
                        className="text-text-secondary hover:text-red-400"
                        aria-label={`Remove ${field.label}`}
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {availableKeys.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-text-primary">Add a field</p>
              <div className="flex flex-wrap gap-2">
                {availableKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => addField(key)}
                    disabled={state.fields.length >= 15}
                    className="inline-flex items-center gap-1 rounded-full border border-border-subtle px-3 py-1 text-xs text-text-secondary hover:text-text-primary hover:border-primary/40 transition-colors disabled:opacity-30"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    {ALLOWED_FIELDS[key].label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </GlassCard>

        {/* Appearance & submit */}
        <GlassCard>
          <h2 className="text-base font-semibold text-text-primary mb-3">
            Appearance &amp; submission
          </h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                Submit button label
              </label>
              <input
                value={state.submitLabel}
                onChange={(e) => setState((s) => ({ ...s, submitLabel: e.target.value }))}
                className={inputClass}
                maxLength={40}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                Success message
              </label>
              <textarea
                value={state.successMessage}
                onChange={(e) => setState((s) => ({ ...s, successMessage: e.target.value }))}
                className={inputClass}
                rows={2}
                maxLength={200}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-primary">
                Accent color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={state.accentColor}
                  onChange={(e) => setState((s) => ({ ...s, accentColor: e.target.value }))}
                  className="h-9 w-14 rounded border border-border-subtle bg-transparent cursor-pointer"
                  aria-label="Accent color"
                />
                <span className="font-mono text-sm text-text-secondary">
                  {state.accentColor}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Toggle
                enabled={state.isActive}
                onChange={(v) => setState((s) => ({ ...s, isActive: v }))}
                label={state.isActive ? "Active (accepting submissions)" : "Inactive"}
              />
            </div>
          </div>
        </GlassCard>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <Button onClick={save} disabled={saving || !state.name.trim()}>
            {saving ? "Saving..." : isNew ? "Create form" : "Save changes"}
          </Button>
          <Link href="/settings/lead-capture/forms">
            <Button variant="secondary">Cancel</Button>
          </Link>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
