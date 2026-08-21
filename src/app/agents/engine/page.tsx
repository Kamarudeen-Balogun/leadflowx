"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { readJson, errorMessage } from "@/lib/http";

// ── Agents → AI Engine ────────────────────────────────────────────────────────
// Bring-your-own-AI: add a provider (key + endpoint + tuning), test it live, and
// choose how it's used (own only / platform only / either as fallback). Keys are
// encrypted at rest server-side; this page never sees a saved key — only a masked
// "···4f2a" and a hasKey flag. Writes + live test are owner/admin only (enforced
// by the API; the UI mirrors the gate with canManage).

interface Provider {
  id: string;
  provider: string;
  label: string | null;
  keyLast4: string | null;
  hasKey: boolean;
  baseUrl: string | null;
  model: string;
  azureApiVersion: string | null;
  azureDeployment: string | null;
  temperature: number | null;
  maxTokens: number | null;
  reasoningLevel: string | null;
  mode: string;
  isActive: boolean;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
}

type ModeValue = "platform" | "only" | "primary" | "fallback";

interface FormState {
  provider: string;
  label: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  azureDeployment: string;
  azureApiVersion: string;
  temperature: string;
  maxTokens: string;
  reasoningLevel: string;
}

const emptyForm: FormState = {
  provider: "openai",
  label: "",
  model: "",
  apiKey: "",
  baseUrl: "",
  azureDeployment: "",
  azureApiVersion: "",
  temperature: "",
  maxTokens: "",
  reasoningLevel: "",
};

// Provider families we support natively. `modelHint` is only placeholder text —
// the user types their own model name.
const PROVIDERS: { value: string; label: string; icon: string; modelHint: string }[] = [
  { value: "openai", label: "OpenAI", icon: "smart_toy", modelHint: "gpt-4o-mini" },
  { value: "anthropic", label: "Anthropic", icon: "auto_awesome", modelHint: "claude-sonnet-4-5" },
  { value: "google", label: "Google Gemini", icon: "stars", modelHint: "gemini-2.0-flash" },
  { value: "cohere", label: "Cohere", icon: "hub", modelHint: "command-r-plus" },
  { value: "mistral", label: "Mistral", icon: "air", modelHint: "mistral-large-latest" },
  { value: "azure-openai", label: "Azure OpenAI", icon: "cloud", modelHint: "your deployment" },
  { value: "custom", label: "Custom (OpenAI-compatible)", icon: "dns", modelHint: "model-name" },
];

const REASONING_LEVELS = ["none", "low", "medium", "high"];

const MODE_OPTIONS: { value: ModeValue; label: string; desc: string; icon: string }[] = [
  { value: "platform", label: "Platform AI", desc: "Use LeadFlowX's built-in AI.", icon: "auto_awesome" },
  { value: "only", label: "My AI only", desc: "Only use your provider — platform AI is never called.", icon: "vpn_key" },
  { value: "primary", label: "My AI, platform backup", desc: "Try your provider first; fall back to platform AI if it fails.", icon: "swap_horiz" },
  { value: "fallback", label: "Platform, my AI backup", desc: "Use platform AI first; fall back to your provider.", icon: "backup" },
];

const inputClass =
  "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

function providerLabel(kind: string): string {
  return PROVIDERS.find((p) => p.value === kind)?.label ?? kind;
}
function providerIcon(kind: string): string {
  return PROVIDERS.find((p) => p.value === kind)?.icon ?? "smart_toy";
}
function requiresBaseUrl(kind: string): boolean {
  return kind === "custom" || kind === "azure-openai";
}

export default function AiEnginePage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [platformConfigured, setPlatformConfigured] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number; sample?: string } | null>(null);

  const [savingMode, setSavingMode] = useState(false);
  const [busyRow, setBusyRow] = useState<string | null>(null);

  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error"; icon: string } | null>(null);
  const notify = (message: string, variant: "success" | "info" | "error" = "success", icon = "check_circle") =>
    setToast({ message, variant, icon });

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/agents/ai-providers");
      if (res.ok) {
        const data = await readJson<{ providers: Provider[]; platformConfigured: boolean; canManage: boolean }>(res);
        setProviders(Array.isArray(data.providers) ? data.providers : []);
        setPlatformConfigured(!!data.platformConfigured);
        setCanManage(!!data.canManage);
      }
    } catch {
      /* empty state handles it */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const active = providers.find((p) => p.isActive) || null;
  const currentMode: ModeValue = active ? ((active.mode as ModeValue) ?? "only") : "platform";
  const selected = PROVIDERS.find((p) => p.value === form.provider) ?? PROVIDERS[0];

  // ── Form helpers ────────────────────────────────────────────────────────────
  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setTestResult(null);
    setFormOpen(true);
  };

  const openEdit = (p: Provider) => {
    setEditingId(p.id);
    setForm({
      provider: p.provider,
      label: p.label ?? "",
      model: p.model,
      apiKey: "", // never reload a saved key
      baseUrl: p.baseUrl ?? "",
      azureDeployment: p.azureDeployment ?? "",
      azureApiVersion: p.azureApiVersion ?? "",
      temperature: p.temperature != null ? String(p.temperature) : "",
      maxTokens: p.maxTokens != null ? String(p.maxTokens) : "",
      reasoningLevel: p.reasoningLevel ?? "",
    });
    setTestResult(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setTestResult(null);
  };

  // Build a create/update payload from the form. apiKey is omitted when blank so
  // an edit keeps the stored key; create validates presence separately.
  const formBody = (f: FormState) => ({
    provider: f.provider,
    label: f.label.trim() || undefined,
    model: f.model.trim(),
    apiKey: f.apiKey.trim() || undefined,
    baseUrl: f.baseUrl.trim() || undefined,
    azureDeployment: f.azureDeployment.trim() || undefined,
    azureApiVersion: f.azureApiVersion.trim() || undefined,
    temperature: f.temperature === "" ? undefined : Number(f.temperature),
    maxTokens: f.maxTokens === "" ? undefined : Number(f.maxTokens),
    reasoningLevel: f.reasoningLevel || undefined,
  });

  // Full valid PUT body from a saved row (for mode/active flips — no key resent).
  const rowBody = (p: Provider) => ({
    provider: p.provider,
    label: p.label ?? undefined,
    model: p.model,
    baseUrl: p.baseUrl ?? undefined,
    azureDeployment: p.azureDeployment ?? undefined,
    azureApiVersion: p.azureApiVersion ?? undefined,
    temperature: p.temperature ?? undefined,
    maxTokens: p.maxTokens ?? undefined,
    reasoningLevel: p.reasoningLevel ?? undefined,
    mode: p.mode,
  });

  const validateForm = (f: FormState): string | null => {
    if (!f.model.trim()) return "Enter the model name for your provider.";
    if (requiresBaseUrl(f.provider) && !f.baseUrl.trim()) {
      return f.provider === "azure-openai"
        ? "Azure OpenAI needs your resource endpoint URL."
        : "A custom provider needs its endpoint base URL.";
    }
    if (!editingId && !f.apiKey.trim()) return "Enter your provider API key.";
    return null;
  };

  // ── Save (create / update) ──────────────────────────────────────────────────
  const handleSave = async () => {
    const err = validateForm(form);
    if (err) {
      notify(err, "error", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editingId ? `/api/agents/ai-providers/${editingId}` : "/api/agents/ai-providers",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formBody(form)),
        },
      );
      if (!res.ok) {
        notify(await errorMessage(res, "Couldn't save your AI provider."), "error", "error");
        return;
      }
      notify(editingId ? "AI provider updated." : "AI provider saved and switched on.", "success", "check_circle");
      closeForm();
      await load();
    } catch {
      notify("Couldn't reach the server. Please try again.", "error", "error");
    } finally {
      setSaving(false);
    }
  };

  // ── Live test ─────────────────────────────────────────────────────────────
  const handleTest = async () => {
    // Test a saved provider by id when editing without a re-typed key; otherwise
    // test the inline config (key required).
    const useSavedId = editingId && !form.apiKey.trim();
    if (!useSavedId) {
      const err = validateForm({ ...form, apiKey: form.apiKey.trim() || "x" }); // key checked below
      if (err) {
        notify(err, "error", "error");
        return;
      }
      if (!form.apiKey.trim()) {
        notify("Enter your API key to run a test (or Save first, then test).", "error", "error");
        return;
      }
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/agents/ai-providers/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(useSavedId ? { id: editingId } : formBody(form)),
      });
      const data = await readJson<{ ok?: boolean; message?: string; error?: string; latencyMs?: number; sample?: string }>(res);
      if (!res.ok) {
        setTestResult({ ok: false, message: data.error || data.message || (await errorMessage(res)) });
      } else {
        setTestResult({
          ok: !!data.ok,
          message: data.message || (data.ok ? "Connected." : "The AI test didn't succeed."),
          latencyMs: data.latencyMs,
          sample: data.sample,
        });
        if (data.ok && useSavedId) load(); // refresh lastTestedAt/lastTestOk
      }
    } catch {
      setTestResult({ ok: false, message: "Couldn't reach the server to run the test." });
    } finally {
      setTesting(false);
    }
  };

  // ── Row actions ─────────────────────────────────────────────────────────────
  const activateRow = async (p: Provider, mode?: ModeValue) => {
    setBusyRow(p.id);
    try {
      const res = await fetch(`/api/agents/ai-providers/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...rowBody(p), mode: mode ?? p.mode, isActive: true }),
      });
      if (!res.ok) {
        notify(await errorMessage(res, "Couldn't switch providers."), "error", "error");
        return;
      }
      await load();
    } catch {
      notify("Couldn't reach the server. Please try again.", "error", "error");
    } finally {
      setBusyRow(null);
    }
  };

  const deleteRow = async (p: Provider) => {
    setBusyRow(p.id);
    try {
      const res = await fetch(`/api/agents/ai-providers/${p.id}`, { method: "DELETE" });
      if (!res.ok) {
        notify(await errorMessage(res, "Couldn't remove the provider."), "error", "error");
        return;
      }
      notify("Provider removed.", "success", "delete");
      if (editingId === p.id) closeForm();
      await load();
    } catch {
      notify("Couldn't reach the server. Please try again.", "error", "error");
    } finally {
      setBusyRow(null);
    }
  };

  // ── Usage mode ──────────────────────────────────────────────────────────────
  const changeMode = async (target: ModeValue) => {
    if (target === currentMode) return;
    if (!canManage) return;

    // Buttons for unavailable modes are already disabled; this is a light guard.
    if (target !== "platform" && providers.length === 0) {
      notify("Add your AI provider first.", "info", "info");
      return;
    }

    setSavingMode(true);
    try {
      if (target === "platform") {
        // Stand down the active provider (implicit platform-only).
        if (active) {
          const res = await fetch(`/api/agents/ai-providers/${active.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...rowBody(active), isActive: false }),
          });
          if (!res.ok) {
            notify(await errorMessage(res, "Couldn't update usage."), "error", "error");
            return;
          }
        }
      } else {
        const targetRow = active ?? providers[0];
        const res = await fetch(`/api/agents/ai-providers/${targetRow.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...rowBody(targetRow), mode: target, isActive: true }),
        });
        if (!res.ok) {
          notify(await errorMessage(res, "Couldn't update usage."), "error", "error");
          return;
        }
      }
      notify("Usage updated.", "success", "check_circle");
      await load();
    } catch {
      notify("Couldn't reach the server. Please try again.", "error", "error");
    } finally {
      setSavingMode(false);
    }
  };

  const modeDisabled = (m: ModeValue): boolean => {
    if (!canManage) return true;
    if (m === "platform") return !platformConfigured;
    if (m === "only") return providers.length === 0;
    // primary / fallback need both an own provider and the platform provider
    return providers.length === 0 || !platformConfigured;
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="max-w-4xl mx-auto flex items-center justify-center min-h-[50vh]">
        <span className="material-symbols-outlined text-3xl text-text-secondary animate-spin">progress_activity</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="mb-6">
        <Link
          href="/agents"
          className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary transition-colors mb-3"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to Agents
        </Link>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary-light text-2xl">bolt</span>
          <h1 className="text-lg sm:text-headline-xl font-bold tracking-tight">AI Engine</h1>
        </div>
        <p className="text-text-secondary text-xs sm:text-sm mt-1">
          Connect your own AI provider to power lead enrichment, scoring, and outreach — or use the platform&apos;s AI.
          Your API key is encrypted and never shown again.
        </p>
      </div>

      {!canManage && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-lg border border-border-subtle bg-surface-container/40">
          <span className="material-symbols-outlined text-text-secondary text-base mt-0.5">lock</span>
          <span className="text-xs text-text-secondary">
            Only an owner or admin can change AI settings. You can view the current setup below.
          </span>
        </div>
      )}

      <div className="space-y-6">
        {/* ── Provider card ─────────────────────────────────────────────────── */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">key</span>
              Your AI provider
            </h2>
            {canManage && !formOpen && (
              <Button size="sm" onClick={openAdd}>
                <span className="material-symbols-outlined text-sm">add</span>
                {providers.length ? "Add another" : "Add provider"}
              </Button>
            )}
          </div>

          {/* Saved providers */}
          {providers.length > 0 && (
            <div className="space-y-2 mb-4">
              {providers.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border-subtle bg-surface-container/30"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-primary text-base">{providerIcon(p.provider)}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{p.label || providerLabel(p.provider)}</p>
                        {p.isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/30 shrink-0">
                            <span className="material-symbols-outlined text-[11px]">check_circle</span>
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary truncate">
                        {providerLabel(p.provider)} · {p.model}
                        {p.keyLast4 ? ` · ···${p.keyLast4}` : ""}
                        {p.lastTestOk === true ? " · tested ✓" : p.lastTestOk === false ? " · test failed" : ""}
                      </p>
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      {!p.isActive && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => activateRow(p)}
                          disabled={busyRow === p.id}
                          title="Use this provider"
                        >
                          Use
                        </Button>
                      )}
                      <button
                        onClick={() => openEdit(p)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-primary hover:bg-surface-container transition-colors"
                        title="Edit"
                      >
                        <span className="material-symbols-outlined text-base">edit</span>
                      </button>
                      <button
                        onClick={() => deleteRow(p)}
                        disabled={busyRow === p.id}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
                        title="Remove"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {providers.length === 0 && !formOpen && (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="material-symbols-outlined text-4xl text-text-secondary/40 mb-3">smart_toy</span>
              <p className="text-sm text-text-secondary">No AI provider connected yet</p>
              <p className="text-xs text-text-secondary/60 mt-1">
                {platformConfigured
                  ? "You're using the platform's AI. Add your own to use your key and models."
                  : "Add your provider to switch AI features back on."}
              </p>
            </div>
          )}

          {/* Add / edit form */}
          {formOpen && (
            <div className="p-4 rounded-lg border border-border-subtle bg-surface-container/40 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{editingId ? "Edit provider" : "Add provider"}</h3>
                <button onClick={closeForm} className="text-text-secondary hover:text-text-primary transition-colors">
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              {/* Provider picker */}
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                  Provider
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {PROVIDERS.map((opt) => {
                    const isSel = form.provider === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, provider: opt.value }))}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                          isSel
                            ? "bg-primary/15 text-primary border-primary/40"
                            : "bg-surface-container/40 text-text-secondary border-border-subtle hover:text-text-primary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">{opt.icon}</span>
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    Nickname <span className="text-text-secondary/50">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.label}
                    onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                    placeholder="e.g. Our OpenAI key"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    Model
                  </label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                    placeholder={selected.modelHint}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* API key */}
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                  API key
                </label>
                {editingId && !form.apiKey ? (
                  <div className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-bg-deep">
                    <span className="flex items-center gap-2 text-xs text-text-secondary">
                      <span className="material-symbols-outlined text-success text-base">lock</span>
                      Key saved (hidden)
                      {providers.find((p) => p.id === editingId)?.keyLast4 && (
                        <span className="text-text-primary">···{providers.find((p) => p.id === editingId)?.keyLast4}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, apiKey: " " }))}
                      className="text-xs text-primary hover:text-primary-light"
                    >
                      Replace
                    </button>
                  </div>
                ) : (
                  <input
                    type="password"
                    value={form.apiKey.trimStart()}
                    onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                    placeholder={editingId ? "Enter a new key to replace the saved one" : "Paste your provider API key"}
                    autoComplete="off"
                    className={inputClass}
                  />
                )}
                <p className="text-[11px] text-text-secondary/70 mt-1">
                  Encrypted at rest. It&apos;s never shown again once saved.
                </p>
              </div>

              {/* Endpoint (custom / azure) */}
              {requiresBaseUrl(form.provider) && (
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                      {form.provider === "azure-openai" ? "Resource endpoint" : "Endpoint base URL"}
                    </label>
                    <input
                      type="url"
                      value={form.baseUrl}
                      onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
                      placeholder={
                        form.provider === "azure-openai"
                          ? "https://my-resource.openai.azure.com"
                          : "https://api.your-host.com/v1"
                      }
                      className={inputClass}
                    />
                    <p className="text-[11px] text-text-secondary/70 mt-1">
                      Public endpoints only — internal and private addresses are blocked for security.
                    </p>
                  </div>
                  {form.provider === "azure-openai" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                          Deployment name
                        </label>
                        <input
                          type="text"
                          value={form.azureDeployment}
                          onChange={(e) => setForm((f) => ({ ...f, azureDeployment: e.target.value }))}
                          placeholder="my-gpt4o-deployment"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                          API version <span className="text-text-secondary/50">(optional)</span>
                        </label>
                        <input
                          type="text"
                          value={form.azureApiVersion}
                          onChange={(e) => setForm((f) => ({ ...f, azureApiVersion: e.target.value }))}
                          placeholder="2024-06-01"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tuning */}
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-2">
                  Fine-tuning <span className="text-text-secondary/50">(optional)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-text-secondary mb-1">Temperature</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={form.temperature}
                      onChange={(e) => setForm((f) => ({ ...f, temperature: e.target.value }))}
                      placeholder="0.7"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-text-secondary mb-1">Max tokens</label>
                    <input
                      type="number"
                      min="1"
                      max="32000"
                      value={form.maxTokens}
                      onChange={(e) => setForm((f) => ({ ...f, maxTokens: e.target.value }))}
                      placeholder="1024"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-text-secondary mb-1">Reasoning</label>
                    <select
                      value={form.reasoningLevel}
                      onChange={(e) => setForm((f) => ({ ...f, reasoningLevel: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="">Default</option>
                      {REASONING_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-text-secondary/70 mt-1">
                  Reasoning level is applied where the provider supports it.
                </p>
              </div>

              {/* Test result */}
              {testResult && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-lg text-sm ${
                    testResult.ok
                      ? "bg-green-500/10 border border-green-500/30 text-green-400"
                      : "bg-red-500/10 border border-red-500/30 text-red-400"
                  }`}
                >
                  <span className="material-symbols-outlined text-base mt-0.5">
                    {testResult.ok ? "check_circle" : "error"}
                  </span>
                  <div className="min-w-0">
                    <p>
                      {testResult.message}
                      {testResult.latencyMs != null && (
                        <span className="opacity-70"> ({testResult.latencyMs} ms)</span>
                      )}
                    </p>
                    {testResult.ok && testResult.sample && (
                      <p className="text-xs opacity-80 mt-1 italic">&ldquo;{testResult.sample}&rdquo;</p>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={handleTest} disabled={testing || saving}>
                  {testing ? (
                    <>
                      <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                      Testing…
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm">science</span>
                      Test my AI
                    </>
                  )}
                </Button>
                <div className="flex items-center gap-2 justify-end">
                  <Button variant="secondary" size="sm" onClick={closeForm} disabled={saving}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={saving || testing}>
                    {saving ? "Saving…" : editingId ? "Save changes" : "Save provider"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </GlassCard>

        {/* ── Usage card ────────────────────────────────────────────────────── */}
        <GlassCard data-tour="ai-usage-mode">
          <h2 className="text-base font-semibold flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-secondary-light text-lg">tune</span>
            How your AI is used
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Choose which AI runs your agents{platformConfigured ? "" : " — platform AI isn't available right now, so add your own to switch AI on"}.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODE_OPTIONS.map((opt) => {
              const isSel = currentMode === opt.value;
              const disabled = modeDisabled(opt.value) && !isSel;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => changeMode(opt.value)}
                  disabled={disabled || savingMode}
                  className={`text-left p-3 rounded-xl border-2 transition-all ${
                    isSel
                      ? "border-secondary bg-secondary/10 shadow-lg shadow-secondary/10"
                      : disabled
                        ? "border-border-subtle opacity-40 cursor-not-allowed"
                        : "border-border-subtle hover:border-text-secondary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span className={`material-symbols-outlined text-base ${isSel ? "text-secondary-light" : "text-text-secondary"}`}>
                        {opt.icon}
                      </span>
                      {opt.label}
                    </span>
                    {isSel && <span className="material-symbols-outlined text-secondary-light text-base">check_circle</span>}
                  </div>
                  <p className="text-[11px] text-text-secondary mt-1 leading-snug">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          {!platformConfigured && (
            <p className="text-[11px] text-text-secondary/70 mt-3 flex items-center gap-1">
              <span className="material-symbols-outlined text-xs">info</span>
              Platform AI options are unavailable until the platform provider is configured.
            </p>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
