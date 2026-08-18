"use client";

import Link from 'next/link';
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback, Suspense } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { createClient } from "@/lib/supabase/client";
import { toggleTheme, getThemePreference } from "@/components/ui/ThemeProvider";
import { LifecycleEmailManager } from "@/components/settings/LifecycleEmailManager";
import { DeleteAccountCard } from "@/components/settings/DeleteAccountCard";
import { WorkspaceSwitcherInline } from "@/components/layout/WorkspaceSwitcherInline";

// Settings tabs. 'lifecycle' (System Emails) is admin-only.
type SettingsTab = 'general' | 'lifecycle';

// ── Interactive Slider Component with Tooltip ────────────────────────────────────

function InteractiveSlider({
  label,
  description,
  value,
  min,
  max,
  onChange,
  color = "secondary",
  suffix = "",
}: {
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  color?: "secondary" | "tertiary" | "primary";
  suffix?: string;
}) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState<number>(0);
  const [sliderRefState, setSliderRefState] = useState<HTMLDivElement | null>(null);

  const colorClasses = {
    secondary: "accent-secondary text-secondary-light",
    tertiary: "accent-tertiary text-tertiary",
    primary: "accent-primary text-primary",
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!sliderRefState) return;
    const rect = sliderRefState.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const calculatedValue = Math.round(min + percentage * (max - min));
    setHoverValue(calculatedValue);
    setHoverPosition(x);
  };

  const handleMouseLeave = () => {
    setHoverValue(null);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!sliderRefState) return;
    const rect = sliderRefState.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const calculatedValue = Math.round(min + percentage * (max - min));
    onChange(calculatedValue);
  };

  // Calculate tick marks
  const tickCount = 5;
  const ticks = [];
  for (let i = 0; i <= tickCount; i++) {
    const tickValue = Math.round(min + (i / tickCount) * (max - min));
    ticks.push(tickValue);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-text-secondary">{description}</p>
        </div>
        <span className={`text-sm font-bold ${colorClasses[color]}`}>{value}{suffix}</span>
      </div>
      <div 
        ref={setSliderRefState}
        className="relative"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        {/* Hover tooltip */}
        {hoverValue !== null && (
          <div 
            className="absolute -top-8 transform -translate-x-1/2 pointer-events-none z-10"
            style={{ left: `${hoverPosition}px` }}
          >
            <div className="px-2 py-1 rounded bg-surface-container-high border border-border-subtle shadow-lg">
              <span className={`text-xs font-bold ${colorClasses[color]}`}>{hoverValue}{suffix}</span>
            </div>
          </div>
        )}
        
        {/* Slider track background with click area */}
        <div className="relative h-6 flex items-center cursor-pointer">
          {/* Track background - visible gray track */}
          <div className="absolute inset-x-0 h-2 bg-surface-container-high rounded-full border border-border-subtle" />
          
          {/* Filled track */}
          <div 
            className="absolute left-0 h-2 rounded-full transition-all"
            style={{ 
              width: `${((value - min) / (max - min)) * 100}%`,
              backgroundColor: color === 'secondary' ? 'var(--color-secondary)' : color === 'tertiary' ? 'var(--color-tertiary)' : 'var(--color-primary)'
            }}
          />
          
          {/* Thumb */}
          <div 
            className="absolute w-5 h-5 bg-white rounded-full shadow-lg border-2 transition-all cursor-grab active:cursor-grabbing hover:scale-110"
            style={{ 
              left: `calc(${((value - min) / (max - min)) * 100}% - 10px)`,
              borderColor: color === 'secondary' ? 'var(--color-secondary)' : color === 'tertiary' ? 'var(--color-tertiary)' : 'var(--color-primary)'
            }}
          />
        </div>
        
        {/* Visual tick marks (no numbers) */}
        <div className="flex justify-between mt-1 px-0.5">
          {ticks.map((_, i) => (
            <div
              key={i}
              className="w-0.5 h-1 bg-surface-container-highest rounded-full"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Auto Save Indicator Component ────────────────────────────────────────────

function AutoSaveIndicator({ autoSaving }: { autoSaving: boolean }) {
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container border border-border-subtle shadow-lg transition-all duration-300 ${autoSaving ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}`}>
      <span className="material-symbols-outlined text-sm animate-spin text-primary">progress_activity</span>
      <span className="text-sm font-medium text-text-primary">Saving...</span>
    </div>
  );
}

// ── Types ────────────────────────────────────────────────────────────────────

interface Settings {
  name: string;
  role: string; // Platform role (admin, owner, viewer)
  jobRole: string; // User's job title (CEO, Manager, etc.)
  email: string;
  company: string;
  autoEnrich: boolean;
  autoScore: boolean;
  autoDraft: boolean;
  autoSequence: boolean;
  autoOutreach: boolean;
  intentThreshold: number;
  highIntentThreshold: number;
  mediumIntentThreshold: number;
  lowIntentThreshold: number;
  highIntentTarget: number;
  enrichmentRateTarget: number;
  pushNotifications: boolean;
  darkMode: string;
  notifyEmailReply: boolean;
  notifyPositiveReply: boolean;
  notifyNegativeReply: boolean;
  notifySequenceComplete: boolean;
  notifyDailyDigest: boolean;
}

const defaultSettings: Settings = {
  name: "",
  role: "",
  jobRole: "",
  email: "",
  company: "",
  autoEnrich: true,
  autoScore: true,
  autoDraft: true,
  autoSequence: false,
  autoOutreach: false,
  intentThreshold: 80,
  highIntentThreshold: 70,
  mediumIntentThreshold: 40,
  lowIntentThreshold: 20,
  highIntentTarget: 50,
  enrichmentRateTarget: 80,
  pushNotifications: true,
  darkMode: "true",
  notifyEmailReply: true,
  notifyPositiveReply: true,
  notifyNegativeReply: false,
  notifySequenceComplete: true,
  notifyDailyDigest: false,
};

// ── Tab Switcher ─────────────────────────────────────────────────────────────

function TabSwitcher({ activeTab, onTabChange, showAdminTabs }: { activeTab: SettingsTab; onTabChange: (tab: SettingsTab) => void; showAdminTabs: boolean }) {
  // The System Emails tab configures platform-wide lifecycle mail and is admin-only.
  const tabs = [
    { id: 'general' as const, label: 'General', icon: 'settings' },
    ...(showAdminTabs
      ? [{ id: 'lifecycle' as const, label: 'System Emails', icon: 'campaign' }]
      : []),
  ];

  return (
    <div className="mb-6">
      <div className="flex gap-2 p-1 bg-surface-container/60 rounded-xl border border-border-subtle">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              data-tour={'tourId' in tab ? tab.tourId : undefined}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 flex-1 ${
                isActive
                  ? 'bg-primary text-white shadow-md'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-container/50'
              }`}
            >
              <span className="material-symbols-outlined text-base">
                {tab.icon}
              </span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── AI Email Template Generator Component ────────────────────────────────────

function AIEmailGenerator({ showToast, onGenerate }: { showToast: (msg: string, variant: "success" | "info", icon: string) => void; onGenerate: (template: any) => void }) {
  const [prompt, setPrompt] = useState('');
  const [segment, setSegment] = useState('all');
  const [generating, setGenerating] = useState(false);
  const [generatedTemplate, setGeneratedTemplate] = useState<{ subject: string; body: string } | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      showToast('Please enter a description for your email template', 'info', 'info');
      return;
    }

    setGenerating(true);
    setGeneratedTemplate(null);

    try {
      const res = await fetch('/api/ai/generate-email-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          segment,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setGeneratedTemplate({
          subject: data.subject,
          body: data.body,
        });
        showToast('Email template generated successfully!', 'success', 'check_circle');
      } else {
        showToast(data.error || 'Failed to generate template', 'info', 'error');
      }
    } catch (err) {
      showToast('Network error', 'info', 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-xl">auto_awesome</span>
          </div>
          <div>
            <h3 className="text-base font-semibold text-text-primary">AI Email Template Generator</h3>
            <p className="text-xs text-text-secondary">Describe your email and let AI create it for you</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">
              Describe your email template
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Create a follow-up email for dormant users who haven't logged in for 30 days. Include a subject line and body that encourages them to return."
              rows={4}
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
            />
          </div>

          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">
              Target Segment
            </label>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
            >
              <option value="all">All Users</option>
              <option value="dormant">Dormant Users</option>
              <option value="trial_expired">Trial Expiring</option>
              <option value="at_risk_churn">At-Risk Churn</option>
              <option value="upgrade_candidate">Upgrade Candidate</option>
              <option value="high_value_prospect">High-Value Prospect</option>
            </select>
          </div>

          <Button
            size="sm"
            onClick={handleGenerate}
            disabled={generating}
            className="w-full"
          >
            {generating ? (
              <>
                <span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>
                Generating...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-sm mr-1">auto_awesome</span>
                Generate Template
              </>
            )}
          </Button>
        </div>
      </div>

      {generatedTemplate && (
        <div className="space-y-4 animate-fade-in">
          <div className="p-6 rounded-2xl border border-success/20 bg-success/5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-success text-lg">preview</span>
                Generated Template
              </h4>
              <Button
                size="sm"
                onClick={() => onGenerate({
                  template_name: 'AI Generated Template',
                  subject: generatedTemplate.subject,
                  body: generatedTemplate.body,
                  segment,
                  is_active: true,
                })}
              >
                <span className="material-symbols-outlined text-sm mr-1">check</span>
                Use This Template
              </Button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1">Subject</label>
                <p className="text-sm text-text-primary bg-bg-deep px-3 py-2 rounded-lg border border-border-subtle">
                  {generatedTemplate.subject}
                </p>
              </div>

              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1">Body</label>
                <div className="bg-bg-deep px-3 py-2 rounded-lg border border-border-subtle text-xs text-text-secondary font-mono whitespace-pre-wrap">
                  {generatedTemplate.body}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Capture Page Branding Manager ────────────────────────────────────────────

const PRESET_COLORS = ["#2563EB", "#7C3AED", "#059669", "#DC2626", "#EA580C", "#0891B2", "#DB2777", "#0F172A"];

function BrandingManager({ showToast }: { showToast: (msg: string, variant: "success" | "info", icon: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paid, setPaid] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [form, setForm] = useState({
    brandLogoUrl: "",
    brandColor: "",
    brandHeadline: "",
    brandSubtext: "",
    brandButtonLabel: "",
  });

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/20 transition-all";

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings/branding");
        if (res.ok) {
          const data = await res.json();
          setForm({
            brandLogoUrl: data.branding.brandLogoUrl || "",
            brandColor: data.branding.brandColor || "",
            brandHeadline: data.branding.brandHeadline || "",
            brandSubtext: data.branding.brandSubtext || "",
            brandButtonLabel: data.branding.brandButtonLabel || "",
          });
          setPaid(!!data.paid);
        }
      } catch {
        showToast("Failed to load branding", "info", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const setField = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  // Upload a company logo file → stored in Supabase Storage by the endpoint,
  // which writes Organization.brandLogoUrl and returns the public URL. We mirror
  // that URL into the form so the preview updates and a subsequent Save is a
  // no-op for the logo (it's already persisted).
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Allow re-selecting the same file later by clearing the input value.
    e.target.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) {
      showToast("Logo must be 500KB or smaller", "info", "error");
      return;
    }
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/settings/branding/logo", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to upload logo", "info", "error");
        return;
      }
      setField("brandLogoUrl", data.url || "");
      showToast("Logo uploaded", "success", "check_circle");
    } catch {
      showToast("Failed to upload logo", "info", "error");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/branding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to save branding", "info", "error");
        return;
      }
      showToast("Branding saved", "success", "check_circle");
    } catch {
      showToast("Failed to save branding", "info", "error");
    } finally {
      setSaving(false);
    }
  };

  const accent = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(form.brandColor) ? form.brandColor : "#3B82F6";
  const previewName = form.brandHeadline || "Get in touch";

  if (loading) {
    return (
      <GlassCard>
        <div className="h-40 rounded-lg bg-surface-container-highest animate-pulse" />
      </GlassCard>
    );
  }

  return (
    <GlassCard>
      <p className="text-sm text-text-secondary mb-5">
        Customize how your public capture page, QR landing, and embed widget look. These control what people see
        when they scan your QR code or open your link-in-bio.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editor */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Headline</label>
            <input
              type="text"
              maxLength={80}
              value={form.brandHeadline}
              onChange={(e) => setField("brandHeadline", e.target.value)}
              placeholder="Get in touch with Acme Inc."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Supporting text</label>
            <textarea
              maxLength={160}
              rows={2}
              value={form.brandSubtext}
              onChange={(e) => setField("brandSubtext", e.target.value)}
              placeholder="Leave your details and we'll get back to you shortly."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Company logo</label>
            <div className="flex items-center gap-2">
              <label className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary cursor-pointer hover:bg-surface-container-high transition-colors ${uploadingLogo ? "opacity-60 pointer-events-none" : ""}`}>
                <span className="material-symbols-outlined text-base">{uploadingLogo ? "progress_activity" : "upload"}</span>
                {uploadingLogo ? "Uploading…" : "Upload logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  disabled={uploadingLogo}
                  onChange={handleLogoUpload}
                />
              </label>
              {form.brandLogoUrl && (
                <button
                  type="button"
                  onClick={() => setField("brandLogoUrl", "")}
                  className="text-xs text-text-secondary hover:text-error transition-colors"
                >
                  Remove
                </button>
              )}
            </div>
            <input
              type="url"
              value={form.brandLogoUrl}
              onChange={(e) => setField("brandLogoUrl", e.target.value)}
              placeholder="https://yoursite.com/logo.png"
              className={`${inputClass} mt-2`}
            />
            <p className="text-[10px] text-text-secondary mt-1">Upload a PNG, JPG, SVG or WebP (max 500KB), or paste a public https link. Used across your emails, capture page, booking, and forms.</p>
          </div>
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Button label</label>
            <input
              type="text"
              maxLength={30}
              value={form.brandButtonLabel}
              onChange={(e) => setField("brandButtonLabel", e.target.value)}
              placeholder="Submit"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Brand color</label>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="color"
                value={accent}
                onChange={(e) => setField("brandColor", e.target.value)}
                aria-label="Brand color picker"
                className="h-9 w-9 rounded-lg border border-border-subtle bg-transparent cursor-pointer p-0.5"
              />
              <input
                type="text"
                value={form.brandColor}
                onChange={(e) => setField("brandColor", e.target.value)}
                placeholder="#2563EB"
                className={`${inputClass} max-w-[130px]`}
              />
              <div className="flex items-center gap-1.5">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setField("brandColor", c)}
                    aria-label={`Use color ${c}`}
                    className="h-6 w-6 rounded-full border border-border-subtle transition-transform hover:scale-110"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live preview */}
        <div>
          <label className="block text-xs text-text-secondary font-medium mb-1.5">Preview</label>
          <div className="rounded-xl border border-border-subtle bg-bg-deep p-6 flex flex-col items-center text-center">
            {form.brandLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.brandLogoUrl} alt="Logo preview" className="mb-4 h-12 w-auto max-w-[180px] object-contain" />
            ) : (
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {previewName.charAt(0).toUpperCase()}
              </div>
            )}
            <p className="text-base font-bold text-text-primary">{previewName}</p>
            <p className="text-xs text-text-secondary mt-1">
              {form.brandSubtext || "Leave your details and we'll get back to you shortly."}
            </p>
            <div className="mt-4 w-full space-y-2 text-left">
              <div className="h-9 rounded-lg border border-border-subtle bg-surface-container" />
              <div className="h-9 rounded-lg border border-border-subtle bg-surface-container" />
            </div>
            <div
              className="mt-3 w-full rounded-lg py-2 text-sm font-semibold text-white text-center"
              style={{ backgroundColor: accent }}
            >
              {form.brandButtonLabel || "Submit"}
            </div>
            <p className={`mt-4 ${paid ? "text-[10px] text-text-secondary/60" : "text-xs text-text-secondary"}`}>
              Powered by LeadFlowX
            </p>
          </div>
          <p className="text-[10px] text-text-secondary mt-2">
            {paid
              ? "On your paid plan, the LeadFlowX credit stays subtle at the bottom."
              : "Upgrade to a paid plan to make the LeadFlowX credit smaller and put your brand front and center."}
          </p>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save branding"}
        </Button>
      </div>
    </GlassCard>
  );
}

// ── Main Settings Page ────────────────────────────────────────────────────────

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span></div>}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [userRole, setUserRole] = useState<string>('owner');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);
  const [showHelpPanel, setShowHelpPanel] = useState(false);

  // Telegram state
  const [botHandle, setBotHandle] = useState<string | null>(null);
  const [telegramChatIds, setTelegramChatIds] = useState<string[]>([]);
  const [newChatId, setNewChatId] = useState("");
  const [addingChatId, setAddingChatId] = useState(false);
  const [showManualSetup, setShowManualSetup] = useState(false);
  const [connectingTelegram, setConnectingTelegram] = useState(false);
  const [showTelegramWelcome, setShowTelegramWelcome] = useState(false);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [telegramUsername, setTelegramUsername] = useState<string | null>(null);
  const [telegramConnectedAt, setTelegramConnectedAt] = useState<string | null>(null);
  const [telegramPending, setTelegramPending] = useState(false);
  const [checkingTelegramStatus, setCheckingTelegramStatus] = useState(false);

  // Webhook state
  const [webhookSecret, setWebhookSecret] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);

  // Contact Support modal state
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({ category: 'question', subject: '', message: '' });
  const [sendingContact, setSendingContact] = useState(false);

  // LinkedIn state
  const [linkedinAccount, setLinkedinAccount] = useState<{ id: string; email: string } | null>(null);
  const [connectingLinkedin, setConnectingLinkedin] = useState(false);
  const [linkedinConnections, setLinkedinConnections] = useState<any[]>([]);
  const [loadingLinkedInConnections, setLoadingLinkedInConnections] = useState(false);
  const [showLinkedInConnections, setShowLinkedInConnections] = useState(false);

  // Twitter state
  const [twitterAccount, setTwitterAccount] = useState<{ id: string; username: string } | null>(null);
  const [connectingTwitter, setConnectingTwitter] = useState(false);
  const [twitterSearchQuery, setTwitterSearchQuery] = useState('#marketing OR #SaaS OR #startup');
  const [twitterMaxResults, setTwitterMaxResults] = useState(10);
  const [isSearchingTwitter, setIsSearchingTwitter] = useState(false);
  const [twitterRecentActivity, setTwitterRecentActivity] = useState<any[]>([]);

  // Password change state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Theme state - read from localStorage directly
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Initialize theme from localStorage on mount
  useEffect(() => {
    setIsDarkMode(getThemePreference());
  }, []);

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  // Fetch social accounts (Twitter, LinkedIn, etc.)
  const fetchSocialAccounts = useCallback(async () => {
    try {
      // Fetch Twitter accounts - use a simple endpoint to check connection status
      const twitterRes = await fetch('/api/twitter/status');
      if (twitterRes.ok) {
        const twitterData = await twitterRes.json();
        if (twitterData.connected && twitterData.account) {
          setTwitterAccount({ id: twitterData.account.id, username: twitterData.account.username || 'Twitter' });
        } else {
          setTwitterAccount(null);
        }
      } else {
        setTwitterAccount(null);
      }
    } catch {
      setTwitterAccount(null);
    }
  }, []);

  // Check for URL params
  useEffect(() => {
    const tab = searchParams.get('tab');
    // 'lifecycle' is admin-only; the render guard enforces it, but don't even
    // select the tab for non-admins so the UI stays consistent.
    if (tab === 'lifecycle' && userRole === 'admin') setActiveTab('lifecycle');

    // Gmail connection now happens on /email-setup and its callback returns
    // there — so only social (Twitter/Telegram) results land here.
    const twitterConnected = searchParams.get('twitter_connected');
    const twitterError = searchParams.get('twitter_error');
    const telegramConnected = searchParams.get('telegram_connected');
    const telegramError = searchParams.get('telegram_error');

    if (twitterConnected === 'true') {
      setToast({ message: "Twitter/X connected successfully!", variant: "success", icon: "check_circle" });
      fetchSocialAccounts();
      router.replace('/settings');
    } else if (twitterError) {
      setToast({ message: `Twitter connection failed: ${twitterError}`, variant: "info", icon: "error" });
      router.replace('/settings');
    } else if (telegramConnected === 'true') {
      setToast({ message: "Telegram connected successfully!", variant: "success", icon: "check_circle" });
      fetchSocialAccounts();
      router.replace('/settings');
    } else if (telegramError) {
      setToast({ message: `Telegram connection failed: ${telegramError}`, variant: "info", icon: "error" });
      router.replace('/settings');
    }
  }, [searchParams, router, userRole, fetchSocialAccounts]);

  // Fetch settings
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, any>) => {
        setLoadingSettings(false);
        setSettings({
          name: data.name ?? "",
          role: data.role ?? "",
          jobRole: data.jobRole ?? "",
          email: data.email ?? "",
          company: data.company ?? "",
          autoEnrich: data.autoEnrich ?? defaultSettings.autoEnrich,
          autoScore: data.autoScore ?? defaultSettings.autoScore,
          autoDraft: data.autoDraft ?? defaultSettings.autoDraft,
          autoSequence: data.autoSequence ?? defaultSettings.autoSequence,
          autoOutreach: data.autoOutreach ?? defaultSettings.autoOutreach,
          intentThreshold: data.intentThreshold ?? defaultSettings.intentThreshold,
          highIntentThreshold: data.highIntentThreshold ?? defaultSettings.highIntentThreshold,
          mediumIntentThreshold: data.mediumIntentThreshold ?? defaultSettings.mediumIntentThreshold,
          lowIntentThreshold: data.lowIntentThreshold ?? defaultSettings.lowIntentThreshold,
          highIntentTarget: data.highIntentTarget ?? defaultSettings.highIntentTarget,
          enrichmentRateTarget: data.enrichmentRateTarget ?? defaultSettings.enrichmentRateTarget,
          pushNotifications: data.pushNotifications ?? defaultSettings.pushNotifications,
          darkMode: data.darkMode ?? defaultSettings.darkMode,
          notifyEmailReply: data.notifyEmailReply === 'true' || data.notifyEmailReply === true,
          notifyPositiveReply: data.notifyPositiveReply ?? defaultSettings.notifyPositiveReply,
          notifyNegativeReply: data.notifyNegativeReply ?? defaultSettings.notifyNegativeReply,
          notifySequenceComplete: data.notifySequenceComplete ?? defaultSettings.notifySequenceComplete,
          notifyDailyDigest: data.notifyDailyDigest ?? defaultSettings.notifyDailyDigest,
        });
        setWebhookSecret(data.webhookSecret || '');
        setUserRole(data.role || 'owner');
      })
      .catch(() => {});
  }, []);

  // Fetch social accounts on mount
  useEffect(() => {
    fetchSocialAccounts();
  }, [fetchSocialAccounts]);

  // Fetch Telegram config
  useEffect(() => {
    fetch("/api/telegram/config")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: any) => {
        setBotHandle(data.botHandle || null);
        setTelegramChatIds(data.chatIds || []);
      })
      .catch(() => {});
  }, []);

  // Handlers
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  // Auto-save settings with debounce - only trigger on actual changes
  const [prevSettings, setPrevSettings] = useState<Settings | null>(null);

  useEffect(() => {
    if (prevSettings && JSON.stringify(settings) !== JSON.stringify(prevSettings)) {
      const timer = setTimeout(() => {
        setAutoSaving(true);
        fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(settings),
        })
          .then((res) => {
            if (res.ok) {
              setToast({ message: "Settings saved", variant: "success", icon: "check_circle" });
            }
          })
          .catch(() => {})
          .finally(() => setAutoSaving(false));
      }, 1000);

      return () => clearTimeout(timer);
    }
    setPrevSettings(settings);
  }, [settings, prevSettings]);

  // handleSave removed - auto-save handles all settings changes

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    document.cookie = 'lfx_session=; path=/; max-age=0';
    // Hard navigation — soft router.push leaves the App Router client cache
    // (previous account's leads/activity/RSC segments) intact and leaks into the
    // next login until a manual hard refresh. Full document replace clears it.
    window.location.href = '/';
  };

  const handleAddChatId = async () => {
    if (!newChatId.trim()) return;
    setAddingChatId(true);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: newChatId.trim() }),
      });
      if (res.ok) {
        setTelegramChatIds((prev) => [...prev, newChatId.trim()]);
        setNewChatId("");
        setToast({ message: "Chat ID added", variant: "success", icon: "check_circle" });
      } else {
        setToast({ message: "Failed to add Chat ID", variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "Failed to add Chat ID", variant: "info", icon: "error" });
    } finally {
      setAddingChatId(false);
    }
  };

  const handleRemoveChatId = async (chatId: string) => {
    try {
      const res = await fetch(`/api/telegram?chatId=${encodeURIComponent(chatId)}`, { method: "DELETE" });
      if (res.ok) {
        setTelegramChatIds((prev) => prev.filter((id) => id !== chatId));
      }
    } catch {}
  };

  // LinkedIn handlers
  const handleConnectLinkedin = async () => {
    setConnectingLinkedin(true);
    try {
      const res = await fetch('/api/auth/linkedin/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect LinkedIn', variant: "info", icon: "error" });
      setConnectingLinkedin(false);
    }
  };

  const handleDisconnectLinkedin = async () => {
    try {
      const res = await fetch('/api/auth/linkedin/disconnect', { method: 'POST' });
      if (res.ok) {
        setLinkedinAccount(null);
        setLinkedinConnections([]);
        setToast({ message: "LinkedIn account disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect LinkedIn", variant: "info", icon: "error" });
    }
  };

  const fetchLinkedInConnections = async () => {
    setLoadingLinkedInConnections(true);
    try {
      const res = await fetch('/api/auth/linkedin/connections');
      if (res.ok) {
        const data = await res.json();
        setLinkedinConnections(data.connections || []);
      }
    } catch {
      setToast({ message: "Failed to load LinkedIn connections", variant: "info", icon: "error" });
    } finally {
      setLoadingLinkedInConnections(false);
    }
  };

  const handleImportLinkedInConnection = async (connectionIds: string[]) => {
    try {
      const res = await fetch('/api/linkedin/import', {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionIds }),
      });
      if (res.ok) {
        setToast({ message: "Connections imported successfully", variant: "success", icon: "check_circle" });
        fetchLinkedInConnections();
      }
    } catch {
      setToast({ message: "Failed to import connections", variant: "info", icon: "error" });
    }
  };

  const handleImportAllLinkedInConnections = async () => {
    try {
      const res = await fetch('/api/linkedin/import-all', {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        setToast({ message: "All connections imported successfully", variant: "success", icon: "check_circle" });
        fetchLinkedInConnections();
      }
    } catch {
      setToast({ message: "Failed to import connections", variant: "info", icon: "error" });
    }
  };

  // Twitter handlers
  const handleConnectTwitter = async () => {
    setConnectingTwitter(true);
    try {
      const res = await fetch('/api/auth/twitter/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Twitter', variant: "info", icon: "error" });
      setConnectingTwitter(false);
    }
  };

  const handleDisconnectTwitter = async () => {
    try {
      const res = await fetch('/api/twitter/status', { method: 'DELETE' });
      if (res.ok) {
        setTwitterAccount(null);
        setTwitterRecentActivity([]);
        setToast({ message: "Twitter account disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect Twitter", variant: "info", icon: "error" });
    }
  };

  const handleSearchTwitter = async () => {
    setIsSearchingTwitter(true);
    try {
      const res = await fetch('/api/twitter/monitor', {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: twitterSearchQuery,
          maxResults: twitterMaxResults,
          type: 'search',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({ message: `Found ${data.results} tweets, ${data.createdLeads} new leads`, variant: "success", icon: "check_circle" });
        setTwitterRecentActivity(data.leads || []);
      } else {
        setToast({ message: data.error || 'Failed to search Twitter', variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "Network error", variant: "info", icon: "error" });
    } finally {
      setIsSearchingTwitter(false);
    }
  };

  // Check Telegram connection status
  const checkTelegramStatus = async () => {
    setCheckingTelegramStatus(true);
    try {
      const res = await fetch('/api/telegram/status');
      if (res.ok) {
        const data = await res.json();
        setTelegramConnected(data.connected);
        setTelegramUsername(data.username);
        setTelegramConnectedAt(data.connectedAt);
        setTelegramPending(data.pending);
      }
    } catch {
      // ignore
    } finally {
      setCheckingTelegramStatus(false);
    }
  };

  // Check Telegram status on mount
  useEffect(() => {
    checkTelegramStatus();
    // Poll for status updates when pending
    const interval = setInterval(() => {
      if (telegramPending) {
        checkTelegramStatus();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [telegramPending]);

  const handleConnectTelegram = async () => {
    setConnectingTelegram(true);
    try {
      const res = await fetch('/api/telegram/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      
      // Open Telegram in a new window/tab
      window.open(data.authUrl, '_blank');
      setTelegramPending(true);
      setToast({ message: "Opening Telegram... Please start the bot to complete connection.", variant: "success", icon: "send" });
      
      // Start polling for connection
      setTimeout(() => {
        checkTelegramStatus();
      }, 2000);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Telegram', variant: "info", icon: "error" });
    } finally {
      setConnectingTelegram(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    try {
      const res = await fetch('/api/telegram/status', { method: 'DELETE' });
      if (res.ok) {
        setTelegramConnected(false);
        setTelegramUsername(null);
        setTelegramConnectedAt(null);
        setTelegramPending(false);
        setToast({ message: "Telegram disconnected", variant: "success", icon: "check_circle" });
      }
    } catch {
      setToast({ message: "Failed to disconnect Telegram", variant: "info", icon: "error" });
    }
  };

  const showToast = (message: string, variant: "success" | "info", icon: string) => {
    setToast({ message, variant, icon });
  };

  // Shorten webhook URL for display (show beginning, ..., ending)
  const formatWebhookUrl = (url: string) => {
    if (url.length <= 25) return url;
    const start = url.substring(0, 18);
    const end = url.substring(url.length - 7);
    return `${start}...${end}`;
  };

  const copyWebhookUrl = () => {
    if (!webhookSecret) return;
    const url = `${window.location.origin}/api/webhook/${webhookSecret}`;
    navigator.clipboard.writeText(url);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleContactSubmit = async () => {
    const { category, subject, message } = contactForm;
    if (!subject.trim() || !message.trim()) {
      showToast('Please add a subject and a message', 'info', 'info');
      return;
    }
    setSendingContact(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, subject, message }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to send');
      }
      setShowContactModal(false);
      setContactForm({ category: 'question', subject: '', message: '' });
      showToast('Feedback sent — our team will review it soon', 'success', 'check_circle');
    } catch (err: any) {
      showToast(err.message || 'Failed to send feedback', 'info', 'error');
    } finally {
      setSendingContact(false);
    }
  };

  // Password change handler
  const handleChangePassword = async () => {
    setPasswordError('');
    
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('All fields are required');
      return;
    }
    
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters');
      return;
    }
    
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }
    
    setChangingPassword(true);
    
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });
      
      if (error) {
        setPasswordError(error.message);
      } else {
        setToast({ message: 'Password updated successfully', variant: 'success', icon: 'check_circle' });
        setShowPasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setPasswordError('Failed to update password');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      <AutoSaveIndicator autoSaving={autoSaving} />

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Settings</h1>
          <p className="text-text-secondary text-sm mt-1">Manage your account preferences and integrations</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Mobile-only workspace switch — the desktop sidebar has its own. */}
          <div className="sm:hidden">
            <WorkspaceSwitcherInline />
          </div>
          <button onClick={() => setShowHelpPanel(true)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">help</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} showAdminTabs={userRole === 'admin'} />

      <div className="space-y-6">
        {/* General Tab */}
        {activeTab === 'general' && (
          <>
            {/* ─────────────────────────────────────────────────────────────────
                ACCOUNT SECTION
                ───────────────────────────────────────────────────────────────── */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-primary text-lg">person</span>
                <h2 className="text-sm font-semibold text-text-primary">Account</h2>
              </div>
              
              {/* Profile Section */}
              <GlassCard>
              {loadingSettings ? (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-5 h-5 rounded bg-surface-container-highest animate-pulse" />
                    <div className="w-20 h-5 rounded bg-surface-container-highest animate-pulse" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="w-16 h-3 rounded bg-surface-container-highest animate-pulse" />
                        <div className="w-full h-10 rounded-lg bg-surface-container-highest animate-pulse" />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
              <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">person</span>
                Profile
                {userRole === 'admin' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-primary/15 text-primary border border-primary/30">
                    <span className="material-symbols-outlined text-xs">admin_panel_settings</span>
                    Admin
                  </span>
                )}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Name</label>
                  <input type="text" value={settings.name} onChange={(e) => update('name', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Job Role</label>
                  <input type="text" value={settings.jobRole} onChange={(e) => update('jobRole', e.target.value)} placeholder="e.g., CEO, Manager" className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Email</label>
                  <input type="email" value={settings.email} disabled className={`${inputClass} opacity-60 cursor-not-allowed`} />
                  <p className="text-[10px] text-text-secondary mt-1">Email cannot be changed</p>
                </div>
                <div>
                  <label className="block text-xs text-text-secondary font-medium mb-1.5">Company</label>
                  <input type="text" value={settings.company} onChange={(e) => update('company', e.target.value)} className={inputClass} />
                </div>
              </div>
              
              {/* Password Change Button */}
              <div className="mt-4 pt-4 border-t border-border-subtle">
                <button
                  onClick={() => setShowPasswordModal(true)}
                  className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-base">lock</span>
                  Change Password
                </button>
              </div>
                </>
              )}
            </GlassCard>

            {/* Password Change Modal */}
            {showPasswordModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => setShowPasswordModal(false)}>
                <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
                  <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary text-xl">lock</span>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold">Change Password</h3>
                        <p className="text-xs text-text-secondary">Enter your new password below</p>
                      </div>
                    </div>
                    <button onClick={() => setShowPasswordModal(false)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                      <span className="material-symbols-outlined text-xl">close</span>
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    {passwordError && (
                      <div className="p-3 rounded-lg bg-error/15 border border-error/30 text-error text-sm animate-shake">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-base">error</span>
                          {passwordError}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs text-text-secondary font-medium mb-1.5">Current Password</label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-text-secondary font-medium mb-1.5">New Password</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 characters"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-text-secondary font-medium mb-1.5">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-border-subtle flex justify-end gap-3">
                    <Button variant="secondary" size="sm" onClick={() => setShowPasswordModal(false)}>Cancel</Button>
                    <Button size="sm" onClick={handleChangePassword} disabled={changingPassword}>
                      {changingPassword ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>
                          Updating...
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm mr-1">check</span>
                          Update Password
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}

             {/* Webhook */}
             <GlassCard data-tour="settings-webhook">
               <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                 <span className="material-symbols-outlined text-primary text-lg">webhook</span>
                 Webhook
               </h2>
               {webhookSecret ? (
                 <div className="flex items-center gap-2">
                   <code className="flex-1 bg-bg-deep px-3 py-2 rounded-lg text-sm text-text-secondary truncate" title={`${window.location.origin}/api/webhook/${webhookSecret}`}>
                     {typeof window !== 'undefined' ? formatWebhookUrl(`${window.location.origin}/api/webhook/${webhookSecret}`) : '...'}
                   </code>
                   <Button variant="secondary" size="sm" onClick={copyWebhookUrl}>
                     <span className="material-symbols-outlined text-sm">{copiedWebhook ? 'check' : 'content_copy'}</span>
                   </Button>
                 </div>
               ) : (
                 <p className="text-sm text-text-secondary">No webhook configured. Save settings to generate one.</p>
               )}
             </GlassCard>
            </div>

            {/* ─────────────────────────────────────────────────────────────────
                PREFERENCES SECTION
                ───────────────────────────────────────────────────────────────── */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-secondary text-lg">tune</span>
                <h2 className="text-sm font-semibold text-text-primary">Preferences</h2>
              </div>

             {/* KPI Targets */}
             <GlassCard>
               <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                 <span className="material-symbols-outlined text-tertiary text-lg">flag</span>
                 KPI Targets
               </h2>
               <div className="space-y-6">
                 <InteractiveSlider
                   label="Intent Score Threshold"
                   description="Minimum score to flag as high-intent"
                   value={settings.intentThreshold}
                   min={50}
                   max={95}
                   onChange={(v) => update("intentThreshold", v)}
                   color="secondary"
                 />
                 <InteractiveSlider
                   label="High-Intent Leads Target"
                   description="Goal for high-intent prospects in your pipeline"
                   value={settings.highIntentTarget}
                   min={1}
                   max={100}
                   onChange={(v) => update("highIntentTarget", v)}
                   color="tertiary"
                 />
                 <InteractiveSlider
                   label="Enrichment Rate Target"
                   description="Goal percentage for AI-enriched leads"
                   value={settings.enrichmentRateTarget}
                   min={50}
                   max={100}
                   onChange={(v) => update("enrichmentRateTarget", v)}
                   color="secondary"
                   suffix="%"
                 />
               </div>
             </GlassCard>

            {/* Notifications */}
            <GlassCard>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary">notifications</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Enable Notifications</p>
                    <p className="text-xs text-text-secondary">Receive alerts for replies and sequence updates</p>
                  </div>
                </div>
                <Toggle enabled={settings.notifyEmailReply} onChange={(v) => {
                  update('notifyEmailReply', v);
                  update('notifyPositiveReply', v);
                  update('notifySequenceComplete', v);
                }} />
              </div>
            </GlassCard>

            {/* Theme */}
            <GlassCard>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary">dark_mode</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Dark Mode</p>
                    <p className="text-xs text-text-secondary">Toggle between dark and light theme</p>
                  </div>
                </div>
                <Toggle enabled={isDarkMode} onChange={(v) => {
                  setIsDarkMode(v);
                  toggleTheme(v);
                }} />
              </div>
            </GlassCard>
            </div>

            {/* ─────────────────────────────────────────────────────────────────
                CAPTURE PAGE BRANDING (admin only)
                ───────────────────────────────────────────────────────────────── */}
            {userRole === 'admin' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 px-1">
                  <span className="material-symbols-outlined text-secondary text-lg">palette</span>
                  <h2 className="text-sm font-semibold text-text-primary">Capture Page Branding</h2>
                </div>
                <BrandingManager showToast={showToast} />
              </div>
            )}

            {/* ─────────────────────────────────────────────────────────────────
                SUPPORT SECTION
                ───────────────────────────────────────────────────────────────── */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-tertiary text-lg">support_agent</span>
                <h2 className="text-sm font-semibold text-text-primary">Support</h2>
              </div>

              {/* Contact Support — opens a form modal that emails our team. */}
              <button type="button" onClick={() => setShowContactModal(true)} className="w-full text-left">
                <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all cursor-pointer">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary">contact_support</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">Contact Support</p>
                      <p className="text-xs text-text-secondary truncate">Questions, feedback, or an issue? Send us a message</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
                </GlassCard>
              </button>
            </div>
          </>
        )}

        {/* Admin-only: platform/system lifecycle emails. */}
        {activeTab === 'lifecycle' && userRole === 'admin' && (
          <LifecycleEmailManager showToast={showToast} />
        )}
      </div>

      {/* Sign Out Section */}
      <div className="mt-8 pt-6 border-t border-border-subtle">
        <GlassCard className="!bg-red-500/5 !border-red-500/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-red-400 text-xl">logout</span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Sign Out</h3>
                <p className="text-xs text-text-secondary">Sign out of your LeadFlowX account</p>
              </div>
            </div>
            <Button 
              variant="secondary" 
              size="sm" 
              onClick={handleLogout}
              className="!border-red-500/30 !text-red-400 hover:!bg-red-500/10 hover:!border-red-500/50"
            >
              <span className="material-symbols-outlined text-sm mr-1">logout</span>
              Sign Out
            </Button>
          </div>
        </GlassCard>
      </div>

      {/* Danger Zone — request account deletion (admin-reviewed) */}
      <div className="mt-4">
        <DeleteAccountCard />
      </div>

      {/* Contact Support Modal */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => !sendingContact && setShowContactModal(false)}>
          <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-xl">contact_support</span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Contact Support</h3>
                  <p className="text-xs text-text-secondary">Tell us what&apos;s going on — we&apos;ll reply by email</p>
                </div>
              </div>
              <button onClick={() => !sendingContact && setShowContactModal(false)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Category</label>
                <select
                  value={contactForm.category}
                  onChange={(e) => setContactForm(f => ({ ...f, category: e.target.value }))}
                  className={inputClass}
                >
                  <option value="question">General question</option>
                  <option value="bug">Report a bug</option>
                  <option value="feature">Feature request</option>
                  <option value="billing">Billing & subscription</option>
                  <option value="feedback">Product feedback</option>
                  <option value="other">Something else</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Subject</label>
                <input
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder="What can we help with?"
                  maxLength={150}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Message</label>
                <textarea
                  value={contactForm.message}
                  onChange={(e) => setContactForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Describe your question, feedback, or issue in detail…"
                  rows={5}
                  maxLength={4000}
                  className={`${inputClass} resize-none`}
                />
              </div>
              <p className="text-[11px] text-text-secondary">We&apos;ll reply to {settings.email || 'your account email'}.</p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setShowContactModal(false)} disabled={sendingContact}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleContactSubmit} disabled={sendingContact}>
                  {sendingContact ? (
                    <>
                      <span className="material-symbols-outlined text-sm mr-1 animate-spin">progress_activity</span>
                      Sending…
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm mr-1">send</span>
                      Send Message
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Panel */}
      <HelpPanel isOpen={showHelpPanel} onClose={() => setShowHelpPanel(false)} />
    </div>
  );
}
