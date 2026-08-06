"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { TEMPLATE_STYLES, wrapEmailHTML } from "@/lib/email-styles";
import { TEMPLATE_VARIABLES, EXAMPLE_TEMPLATE, renderTemplate, buildTemplateVars } from "@/lib/email-template";

// ── Email Templates Manager ──────────────────────────────────────────────────
// Custom-template CRUD (create/edit/delete, set-default) with a live preview
// that mirrors the send path exactly. Talks to /api/email-templates. Extracted
// from settings/page.tsx so it can be the canonical editor on /email-setup.

// Realistic sample data so the live preview shows a filled-in email rather than
// raw {{tokens}}. Mirrors the token set in TEMPLATE_VARIABLES.
const PREVIEW_SAMPLE = buildTemplateVars({
  name: "Jordan Rivera",
  email: "jordan@acme.io",
  company: "Acme Industries",
  title: "VP of Operations",
  location: "Austin, TX",
  industry: "Manufacturing",
  senderName: "Alex Chen",
  senderTitle: "Founder",
  senderCompany: "LeadFlowX",
});

// Turn a plain-text (or lightly-HTML) body into the paragraph markup the send
// path produces, so the preview matches what actually goes out.
function bodyToHtml(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "<p style='color:#9ca3af'>Your email body will appear here…</p>";
  if (trimmed.includes("<p") || trimmed.includes("<table") || trimmed.includes("<div")) {
    return trimmed; // author already wrote HTML
  }
  return `<p>${trimmed.replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br>")}</p>`;
}

// A fresh template form. "Custom" style reveals the five color fields below;
// empty color values simply fall back to the platform preset at render time.
const EMPTY_TEMPLATE_FORM = {
  template_name: '',
  subject: '',
  body: '',
  style: 'professional',
  is_active: true,
  is_default: false,
  custom_header: '',
  custom_accent: '',
  custom_bg: '',
  custom_text: '',
  custom_button: '',
};
// Only 6-digit hex reaches the preview/customColors (matches the server guard);
// blanks/partials are dropped so the preset shows through instead.
function hexOrUndef(v: string): string | undefined {
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined;
}

// The header field may hold a hex OR a `linear-gradient(<angle>deg, #a, #b)`
// string — the same conservative shape wrapEmailHTML's isSafeHeader allows. The
// gradient editor works on structured parts; these two helpers convert between
// that structure and the stored string so the backend/preview see one format.
const GRADIENT_RE = /^linear-gradient\(\s*(-?\d{1,3})deg\s*,\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)$/;

function parseGradient(v: string): { angle: number; from: string; to: string } | null {
  const m = GRADIENT_RE.exec((v || "").trim());
  if (!m) return null;
  return { angle: Number(m[1]), from: m[2], to: m[3] };
}

/** Compose a two-stop gradient string in the exact shape the validators accept. */
function makeGradient(angle: number, from: string, to: string): string {
  const a = Math.max(0, Math.min(360, Math.round(angle)));
  return `linear-gradient(${a}deg, ${from}, ${to})`;
}

// Header-band editor: toggles between a Solid color and a two-stop Gradient.
// It reads/writes a single string (`value`) that is either a #hex or a
// `linear-gradient(<angle>deg, #a, #b)` — the exact shapes the send path and
// wrapEmailHTML's isSafeHeader allow. Empty string ⇒ use the platform preset.
function HeaderColorControl({
  value,
  onChange,
  inputClass,
}: {
  value: string;
  onChange: (next: string) => void;
  inputClass: string;
}) {
  const gradient = parseGradient(value);
  const mode: "solid" | "gradient" = gradient ? "gradient" : "solid";
  const solidSwatch = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2563EB";

  // Sensible defaults when flipping to gradient from a solid/empty value.
  const g = gradient ?? { angle: 135, from: solidSwatch, to: "#3B82F6" };

  const setMode = (next: "solid" | "gradient") => {
    if (next === mode) return;
    if (next === "gradient") onChange(makeGradient(g.angle, g.from, g.to));
    else onChange(gradient ? gradient.from : (value || ""));
  };

  return (
    <div className="space-y-2 pb-1 border-b border-border-subtle/60">
      <div className="flex items-center gap-2">
        <span className="text-xs text-text-secondary w-[92px] flex-shrink-0">Header band</span>
        <div className="inline-flex rounded-lg border border-border-subtle overflow-hidden">
          {(["solid", "gradient"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-2.5 py-1 text-[11px] capitalize transition-colors ${
                mode === m ? "bg-primary/15 text-primary" : "text-text-secondary hover:bg-surface-container-high"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="ml-auto text-[10px] text-text-secondary hover:text-error transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      {mode === "solid" ? (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={solidSwatch}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Header color picker"
            className="h-9 w-9 rounded-lg border border-border-subtle bg-transparent cursor-pointer p-0.5 flex-shrink-0"
          />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="#2563EB"
            className={`${inputClass} max-w-[130px]`}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={g.from}
              onChange={(e) => onChange(makeGradient(g.angle, e.target.value, g.to))}
              aria-label="Gradient start color"
              className="h-9 w-9 rounded-lg border border-border-subtle bg-transparent cursor-pointer p-0.5 flex-shrink-0"
            />
            <span className="text-[11px] text-text-secondary">from</span>
            <input
              type="color"
              value={g.to}
              onChange={(e) => onChange(makeGradient(g.angle, g.from, e.target.value))}
              aria-label="Gradient end color"
              className="h-9 w-9 rounded-lg border border-border-subtle bg-transparent cursor-pointer p-0.5 flex-shrink-0"
            />
            <span className="text-[11px] text-text-secondary">to</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={360}
              value={g.angle}
              onChange={(e) => onChange(makeGradient(Number(e.target.value), g.from, g.to))}
              aria-label="Gradient angle"
              className="flex-1 accent-primary"
            />
            <span className="text-[11px] text-text-secondary w-10 text-right">{g.angle}°</span>
          </div>
          <div
            className="h-6 rounded-md border border-border-subtle"
            style={{ background: makeGradient(g.angle, g.from, g.to) }}
          />
        </div>
      )}
    </div>
  );
}

export function EmailTemplatesManager({ showToast }: { showToast: (msg: string, variant: "success" | "info", icon: string) => void }) {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  // Free-tier custom-styled send allowance (null limit/remaining ⇒ paid = unlimited).
  const [paid, setPaid] = useState(false);
  const [sendLimit, setSendLimit] = useState<number | null>(null);
  const [sendsRemaining, setSendsRemaining] = useState<number | null>(null);
  // Org branding so the preview reflects a real send (logo + name + accent).
  const [brandName, setBrandName] = useState<string | null>(null);
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | null>(null);
  const [brandColor, setBrandColor] = useState<string | null>(null);
  const [formData, setFormData] = useState({ ...EMPTY_TEMPLATE_FORM });

  const isCustom = formData.style === 'custom';

  // Build the customColors object the way the send path does, so the preview
  // matches a real send. The header accepts a hex OR a validated gradient
  // string; the rest are 6-digit hex only.
  const customColors = useMemo(
    () => ({
      header: hexOrUndef(formData.custom_header) ?? (parseGradient(formData.custom_header) ? formData.custom_header.trim() : undefined),
      accent: hexOrUndef(formData.custom_accent),
      bg: hexOrUndef(formData.custom_bg),
      text: hexOrUndef(formData.custom_text),
      button: hexOrUndef(formData.custom_button),
    }),
    [formData.custom_header, formData.custom_accent, formData.custom_bg, formData.custom_text, formData.custom_button],
  );

  // Whether this org's own branding (logo / brand color / custom colors) would
  // actually be applied to a send right now — mirrors the send-path gating so
  // the preview doesn't overstate what an exhausted free org receives. Paid =
  // always; free = only while the lifetime demo allowance has units left.
  const wouldBrand = paid || (sendsRemaining ?? 0) > 0;

  // Live preview: render tokens against sample data, wrap in the chosen style,
  // exactly as wrapEmailHTML does at send time. Recomputed as the user types.
  // When the org has branding to show and is allowed to (paid or within the
  // free allowance), include the logo + name + accent so the preview matches a
  // real send; once a free org is out of allowance it falls back to the plain
  // platform look, which is exactly what the recipient would get.
  const previewHtml = useMemo(() => {
    const renderedBody = renderTemplate(bodyToHtml(formData.body), PREVIEW_SAMPLE, { escapeValues: true });
    return wrapEmailHTML(renderedBody, formData.style, {
      platformMark: paid ? "subtle" : "prominent",
      ...(wouldBrand
        ? {
            brandName: brandName || undefined,
            logoUrl: brandLogoUrl || undefined,
            accentColor: brandColor || undefined,
            ...(isCustom ? { customColors } : {}),
          }
        : {}),
    });
  }, [formData.body, formData.style, isCustom, customColors, paid, wouldBrand, brandName, brandLogoUrl, brandColor]);

  const previewSubject = useMemo(
    () => renderTemplate(formData.subject, PREVIEW_SAMPLE) || "(no subject)",
    [formData.subject],
  );

  const fetchTemplates = async () => {
    try {
      const res = await fetch('/api/email-templates');
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates || []);
        setPaid(!!data.paid);
        setSendLimit(data.customStyledSendLimit ?? null);
        setSendsRemaining(data.customStyledSendsRemaining ?? null);
        setBrandName(data.brandName ?? null);
        setBrandLogoUrl(data.brandLogoUrl ?? null);
        setBrandColor(data.brandColor ?? null);
      }
    } catch (err) {
      showToast('Failed to load templates', 'info', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch templates on mount
  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSave = async () => {
    if (!formData.template_name || !formData.subject || !formData.body) {
      showToast('Please fill in all required fields', 'info', 'error');
      return;
    }

    try {
      const method = editingTemplate ? 'PUT' : 'POST';
      const url = '/api/email-templates';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTemplate?.id,
          template_name: formData.template_name,
          subject: formData.subject,
          body: formData.body,
          style: formData.style,
          is_active: formData.is_active,
          is_default: formData.is_default,
          // Only meaningful for the "custom" style; server ignores otherwise.
          custom_header: formData.custom_header,
          custom_accent: formData.custom_accent,
          custom_bg: formData.custom_bg,
          custom_text: formData.custom_text,
          custom_button: formData.custom_button,
        }),
      });

      if (res.ok) {
        showToast(editingTemplate ? 'Template updated' : 'Template created', 'success', 'check_circle');
        setShowModal(false);
        setEditingTemplate(null);
        setFormData({ ...EMPTY_TEMPLATE_FORM });
        fetchTemplates();
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to save template', 'info', 'error');
      }
    } catch (err) {
      showToast('Network error', 'info', 'error');
    }
  };

  const [deleteTemplateConfirm, setDeleteTemplateConfirm] = useState<string | null>(null);

  const handleDeleteClick = (id: string) => {
    setDeleteTemplateConfirm(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTemplateConfirm) return;

    try {
      const res = await fetch(`/api/email-templates?id=${deleteTemplateConfirm}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Template deleted', 'success', 'delete');
        setDeleteTemplateConfirm(null);
        fetchTemplates();
      } else {
        showToast('Failed to delete template', 'info', 'error');
      }
    } catch (err) {
      showToast('Network error', 'info', 'error');
    }
  };

  const handleEdit = (template: any) => {
    setEditingTemplate(template);
    // "custom" isn't in TEMPLATE_STYLES; keep it as-is, otherwise fall back to a
    // known preset. Hydrate the color fields (blank when null) for the pickers.
    const style =
      template.style === 'custom' || template.style in TEMPLATE_STYLES
        ? template.style
        : 'professional';
    setFormData({
      template_name: template.template_name,
      subject: template.subject,
      body: template.body,
      style,
      is_active: template.is_active,
      is_default: !!template.is_default,
      custom_header: template.custom_header || '',
      custom_accent: template.custom_accent || '',
      custom_bg: template.custom_bg || '',
      custom_text: template.custom_text || '',
      custom_button: template.custom_button || '',
    });
    setShowModal(true);
  };

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">format_paint</span>
            Email Templates
          </h2>
          <p className="text-xs text-text-secondary">Design reusable outreach emails and preview them live before saving</p>
        </div>
        <Button size="sm" onClick={() => { setEditingTemplate(null); setFormData({ ...EMPTY_TEMPLATE_FORM }); setShowModal(true); }}>
          <span className="material-symbols-outlined text-sm">add</span>
          New Template
        </Button>
      </div>

      {/* Templates List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span>
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <span className="material-symbols-outlined text-4xl text-text-secondary/40 mb-3">description</span>
          <p className="text-sm text-text-secondary">No email templates yet</p>
          <p className="text-xs text-text-secondary/60 mt-1">Create a template to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((template) => {
            const isCustomRow = template.style === 'custom';
            const styleLabel = isCustomRow
              ? 'Custom'
              : (TEMPLATE_STYLES[template.style as string] || TEMPLATE_STYLES.professional).name;
            return (
              <div key={template.id} className="flex items-center justify-between p-4 rounded-xl border border-border-subtle bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${template.is_active ? 'bg-success/10' : 'bg-warning/10'}`}>
                    <span className={`material-symbols-outlined text-lg ${template.is_active ? 'text-success' : 'text-warning'}`}>email</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text-primary truncate">{template.template_name}</p>
                    <p className="text-xs text-text-secondary truncate">{template.subject}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full ${template.is_active ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}>
                    <span className="material-symbols-outlined text-xs">{template.is_active ? 'check_circle' : 'pause_circle'}</span>
                    {template.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
                    <span className="material-symbols-outlined text-xs">palette</span>
                    {styleLabel}
                  </span>
                  {template.is_default && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-primary/15 text-primary">
                      <span className="material-symbols-outlined text-xs">star</span>
                      Default
                    </span>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => handleEdit(template)} className="text-primary hover:text-primary-light">
                    <span className="material-symbols-outlined text-sm">edit</span>
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => handleDeleteClick(template.id)} className="text-red-400 hover:text-red-300">
                    <span className="material-symbols-outlined text-sm">delete</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Template Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteTemplateConfirm}
        title="Delete Template"
        message="Are you sure you want to delete this email template? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTemplateConfirm(null)}
      />

      {/* Template Modal — editor on the left, live preview on the right */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => setShowModal(false)}>
          <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="bg-surface-container border-b border-border-subtle px-6 py-4 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-xl">format_paint</span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{editingTemplate ? 'Edit Template' : 'New Template'}</h3>
                  <p className="text-xs text-text-secondary">Pick a style and see the exact email your leads will receive</p>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 overflow-hidden flex-1 min-h-0">
              {/* Left: editor */}
              <div className="p-6 space-y-4 overflow-y-auto border-r border-border-subtle">
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Template Name</label>
                  <input type="text" value={formData.template_name} onChange={(e) => setFormData({ ...formData, template_name: e.target.value })} placeholder="e.g., Intro outreach" className={inputClass} />
                </div>

                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Subject</label>
                  <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} placeholder="Email subject line" className={inputClass} />
                </div>

                {/* Style picker over the curated TEMPLATE_STYLES + a Custom mode */}
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Style</label>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(TEMPLATE_STYLES).map(([id, meta]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFormData({ ...formData, style: id })}
                        className={`flex items-start gap-2 p-2.5 rounded-lg border-2 text-left transition-all ${
                          formData.style === id
                            ? "border-primary bg-primary/10"
                            : "border-border-subtle hover:border-text-secondary/40"
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full mt-0.5 flex-shrink-0" style={{ background: meta.colors.header }} />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-text-primary">{meta.name}</span>
                          <span className="block text-[10px] text-text-secondary leading-tight">{meta.description}</span>
                        </span>
                      </button>
                    ))}
                    {/* Custom mode — reveals the five color pickers below. */}
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, style: "custom" })}
                      className={`flex items-start gap-2 p-2.5 rounded-lg border-2 text-left transition-all ${
                        isCustom
                          ? "border-primary bg-primary/10"
                          : "border-border-subtle hover:border-text-secondary/40"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full mt-0.5 flex-shrink-0"
                        style={{ background: "conic-gradient(#ef4444,#f59e0b,#10b981,#3b82f6,#8b5cf6,#ef4444)" }}
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-text-primary">Custom</span>
                        <span className="block text-[10px] text-text-secondary leading-tight">Your own company colors</span>
                      </span>
                    </button>
                  </div>
                </div>

                {/* Custom color pickers — shown only for the Custom style. */}
                {isCustom && (
                  <div className="rounded-lg border border-border-subtle bg-bg-deep/40 p-3 space-y-3">
                    <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Company colors</p>

                    {/* Header band — supports a solid color OR a two-stop
                        gradient (angle + two hexes), matching what emails can
                        actually render. */}
                    <HeaderColorControl
                      value={formData.custom_header}
                      onChange={(next) => setFormData({ ...formData, custom_header: next })}
                      inputClass={inputClass}
                    />

                    {([
                      ["custom_accent", "Links & accent", "#3B82F6"],
                      ["custom_bg", "Background", "#FFFFFF"],
                      ["custom_text", "Body text", "#374151"],
                      ["custom_button", "Button", "#3B82F6"],
                    ] as const).map(([key, label, placeholder]) => {
                      const val = formData[key];
                      const swatch = /^#[0-9a-fA-F]{6}$/.test(val) ? val : placeholder;
                      return (
                        <div key={key} className="flex items-center gap-2">
                          <input
                            type="color"
                            value={swatch}
                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                            aria-label={`${label} color picker`}
                            className="h-9 w-9 rounded-lg border border-border-subtle bg-transparent cursor-pointer p-0.5 flex-shrink-0"
                          />
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                            placeholder={placeholder}
                            className={`${inputClass} max-w-[130px]`}
                          />
                          <span className="text-xs text-text-secondary">{label}</span>
                          {val && (
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, [key]: '' })}
                              className="ml-auto text-[10px] text-text-secondary hover:text-error transition-colors"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <p className="text-[10px] text-text-secondary">Empty fields use the platform default. Colors render reliably across email clients.</p>
                    {!paid && sendLimit != null && (
                      <p className="text-[10px] text-warning">
                        {sendsRemaining != null && sendsRemaining > 0
                          ? `Free preview: ${sendsRemaining} of ${sendLimit} custom-styled sends left. Subscribe for unlimited.`
                          : `You've used all ${sendLimit} free custom-styled sends. Custom emails now send with the platform look until you subscribe.`}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Email Body</label>
                  <textarea
                    value={formData.body}
                    onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                    rows={8}
                    className={`${inputClass} font-mono text-xs`}
                    placeholder={EXAMPLE_TEMPLATE.body}
                  />
                  <p className="text-[10px] text-text-secondary mt-1">Plain text or HTML. Tokens below are filled per lead when the email sends — the preview shows sample values.</p>
                </div>

                {/* Available variables legend + worked example */}
                <div className="rounded-lg border border-border-subtle bg-bg-deep/40 p-3">
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Available variables</p>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {TEMPLATE_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        title={v.description}
                        onClick={() => setFormData((prev) => ({ ...prev, body: prev.body + v.token }))}
                        className="px-2 py-0.5 rounded-md bg-surface-container border border-border-subtle text-[11px] font-mono text-secondary hover:bg-surface-container-high transition-colors cursor-pointer"
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, template_name: prev.template_name || EXAMPLE_TEMPLATE.templateName, subject: EXAMPLE_TEMPLATE.subject, body: EXAMPLE_TEMPLATE.body }))}
                    className="text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    Load example template
                  </button>
                </div>

                <div className="flex items-center gap-5">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 text-primary bg-bg-deep border-border-subtle rounded focus:ring-primary/20"
                    />
                    <label htmlFor="is_active" className="text-sm text-text-primary">Active</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_default"
                      checked={formData.is_default}
                      onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                      className="w-4 h-4 text-primary bg-bg-deep border-border-subtle rounded focus:ring-primary/20"
                    />
                    <label htmlFor="is_default" className="text-sm text-text-primary" title="Auto-loaded when composing an email to a lead">
                      Default template
                    </label>
                  </div>
                </div>
              </div>

              {/* Right: live preview */}
              <div className="p-6 overflow-y-auto bg-bg-deep/20">
                <div className="flex items-center gap-2 mb-3">
                  <span className="material-symbols-outlined text-text-secondary text-base">visibility</span>
                  <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Live preview</span>
                </div>
                <div className="rounded-xl border border-border-subtle overflow-hidden bg-white">
                  <div className="px-4 py-2 border-b border-border-subtle bg-surface-container/60">
                    <p className="text-[10px] text-text-secondary">Subject</p>
                    <p className="text-xs font-medium text-text-primary truncate">{previewSubject}</p>
                  </div>
                  <iframe
                    title="Email preview"
                    srcDoc={previewHtml}
                    className="w-full h-[420px] bg-white"
                    sandbox=""
                  />
                </div>
                <p className="text-[10px] text-text-secondary mt-2">This is exactly how the email is wrapped and sent. Sample lead data shown; real values fill in per recipient.</p>
              </div>
            </div>

            <div className="bg-surface-container border-t border-border-subtle px-6 py-4 flex justify-end gap-3 flex-shrink-0">
              <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button size="sm" onClick={handleSave}>
                <span className="material-symbols-outlined text-sm mr-1">check</span>
                Save Template
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
