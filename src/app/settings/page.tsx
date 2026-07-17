"use client";

import Link from 'next/link';
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback, Suspense } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { createClient } from "@/lib/supabase/client";
import { TEMPLATE_STYLES } from "@/lib/email-styles";
import { toggleTheme } from "@/components/ui/ThemeProvider";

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
          {/* Track background */}
          <div className="absolute inset-x-0 h-1.5 bg-surface-container-highest rounded-full" />
          
          {/* Filled track */}
          <div 
            className="absolute left-0 h-1.5 bg-current rounded-full transition-all"
            style={{ 
              width: `${((value - min) / (max - min)) * 100}%`,
              color: color === 'secondary' ? 'var(--color-secondary)' : color === 'tertiary' ? 'var(--color-tertiary)' : 'var(--color-primary)'
            }}
          />
          
          {/* Thumb */}
          <div 
            className="absolute w-4 h-4 bg-white rounded-full shadow-md border-2 transition-all cursor-grab active:cursor-grabbing"
            style={{ 
              left: `calc(${((value - min) / (max - min)) * 100}% - 8px)`,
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

interface EmailAccount {
  id: string;
  email: string;
  provider: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  imapHost?: string;
  imapPort?: number;
  imapUser?: string;
  imapPass?: string;
  oauthToken?: string;
  oauthRefreshToken?: string;
  oauthTokenExpiry?: string;
}

interface NewAccountForm {
  email: string;
  provider: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
  imapHost: string;
  imapPort: string;
  imapUser: string;
  imapPass: string;
}

const emptyForm: NewAccountForm = {
  email: "",
  provider: "smtp",
  smtpHost: "",
  smtpPort: "",
  smtpUser: "",
  smtpPass: "",
  imapHost: "",
  imapPort: "",
  imapUser: "",
  imapPass: "",
};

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

function TabSwitcher({ activeTab, onTabChange, showTemplatesTab }: { activeTab: 'general' | 'email' | 'templates' | 'automation'; onTabChange: (tab: 'general' | 'email' | 'templates' | 'automation') => void; showTemplatesTab: boolean }) {
  const baseTabs = [
    { id: 'general' as const, label: 'General', icon: 'settings' },
    { id: 'email' as const, label: 'Email', icon: 'mail', tourId: 'settings-email-tab' },
    { id: 'automation' as const, label: 'Automation', icon: 'smart_toy' },
  ] as const;

  const tabs = showTemplatesTab 
    ? [...baseTabs, { id: 'templates' as const, label: 'Templates', icon: 'format_paint' }]
    : baseTabs;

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

// ── Email Account Modal ───────────────────────────────────────────────────────

function EmailAccountModal({
  isOpen,
  onClose,
  editingAccount,
  form,
  setForm,
  onAdd,
  adding,
  showToast,
}: {
  isOpen: boolean;
  onClose: () => void;
  editingAccount: EmailAccount | null;
  form: NewAccountForm;
  setForm: React.Dispatch<React.SetStateAction<NewAccountForm>>;
  onAdd: () => void;
  adding: boolean;
  showToast: (msg: string, variant: "success" | "info", icon: string) => void;
}) {
  const [detectingImap, setDetectingImap] = useState(false);
  const [showImapHelp, setShowImapHelp] = useState(false);

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/20 transition-all";

  const handleAutoDetectImap = async () => {
    if (!form.email) {
      showToast("Enter an email address first", "info", "info");
      return;
    }
    setDetectingImap(true);
    try {
      const res = await fetch("/api/email-accounts/imap-detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email }),
      });
      if (res.ok) {
        const data = await res.json();
        setForm((f) => ({
          ...f,
          imapHost: data.imapHost || f.imapHost,
          imapPort: data.imapPort ? String(data.imapPort) : f.imapPort,
        }));
        if (data.reachable) {
          showToast(`IMAP detected: ${data.imapHost}:${data.imapPort}`, "success", "check_circle");
        } else {
          showToast("IMAP host guessed but could not verify connection", "info", "info");
        }
      }
    } catch {
      showToast("IMAP detection failed", "info", "error");
    } finally {
      setDetectingImap(false);
    }
  };

  const handleCopySmtpToImap = async () => {
    let imapHost = "";
    let imapPort = "993";

    if (form.email) {
      try {
        const res = await fetch("/api/email-accounts/imap-detect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: form.email }),
        });
        if (res.ok) {
          const data = await res.json();
          imapHost = data.imapHost || "";
          imapPort = data.imapPort ? String(data.imapPort) : "993";
        }
      } catch {}
    }

    setForm((f) => ({
      ...f,
      imapHost: imapHost || f.imapHost,
      imapPort: imapPort || f.imapPort,
      imapUser: f.smtpUser || f.email || f.imapUser,
      imapPass: f.smtpPass || f.imapPass,
    }));
    showToast("SMTP credentials copied to IMAP", "success", "content_copy");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
      <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="bg-surface-container border-b border-border-subtle px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-xl">mail</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold">{editingAccount ? "Edit Email Account" : "Add Email Account"}</h3>
              <p className="text-xs text-text-secondary">Configure SMTP for sending and IMAP for reply detection</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* SMTP Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-base text-primary">outgoing_mail</span>
              <h4 className="text-sm font-semibold text-text-primary">SMTP Settings</h4>
              <span className="text-xs text-text-secondary">(for sending emails)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Email Address</label>
                <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="you@company.com" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Provider</label>
                <select value={form.provider} onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))} className={inputClass}>
                  <option value="smtp">SMTP</option>
                  <option value="gmail">Gmail</option>
                  <option value="outlook">Outlook</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">SMTP Host</label>
                <input type="text" value={form.smtpHost} onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))} placeholder="smtp.example.com" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">SMTP Port</label>
                <input type="text" value={form.smtpPort} onChange={(e) => setForm((f) => ({ ...f, smtpPort: e.target.value }))} placeholder="587" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">SMTP User</label>
                <input type="text" value={form.smtpUser} onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))} placeholder={form.email || "you@company.com"} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">SMTP Password</label>
                <input type="password" value={form.smtpPass} onChange={(e) => setForm((f) => ({ ...f, smtpPass: e.target.value }))} placeholder="••••••••" className={inputClass} />
              </div>
            </div>
          </div>

          {/* IMAP Settings */}
          <div className="pt-4 border-t border-border-subtle space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-secondary">inbox</span>
                <h4 className="text-sm font-semibold text-text-primary">IMAP Settings</h4>
                <span className="text-xs text-text-secondary">(for reply detection)</span>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={handleAutoDetectImap} disabled={detectingImap} className="text-xs text-primary hover:text-primary-light flex items-center gap-1 disabled:opacity-50 px-2 py-1 rounded hover:bg-primary/10 transition-colors">
                  {detectingImap ? <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span> : <span className="material-symbols-outlined text-sm">search</span>}
                  {detectingImap ? "Detecting..." : "Auto-detect"}
                </button>
                <button type="button" onClick={handleCopySmtpToImap} className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1 px-2 py-1 rounded hover:bg-surface-container/80 transition-colors">
                  <span className="material-symbols-outlined text-sm">content_copy</span>
                  Copy SMTP
                </button>
                <button type="button" onClick={() => setShowImapHelp(!showImapHelp)} className="text-xs text-text-secondary hover:text-text-primary p-1 rounded hover:bg-surface-container/80 transition-colors">
                  <span className="material-symbols-outlined text-sm">help</span>
                </button>
              </div>
            </div>

            {showImapHelp && (
              <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 text-xs text-text-secondary space-y-2">
                <p className="font-semibold text-text-primary">IMAP Setup Help</p>
                <p>IMAP lets LeadFlowX detect replies to your outreach emails automatically.</p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li><strong>Gmail:</strong> Use an App Password (not your regular password).</li>
                  <li><strong>Outlook:</strong> Use your account password or App Password if 2FA is enabled.</li>
                  <li><strong>Custom domain:</strong> Check your email provider docs for IMAP host/port.</li>
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">IMAP Host</label>
                <input type="text" value={form.imapHost} onChange={(e) => setForm((f) => ({ ...f, imapHost: e.target.value }))} placeholder="imap.example.com" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">IMAP Port</label>
                <input type="text" value={form.imapPort} onChange={(e) => setForm((f) => ({ ...f, imapPort: e.target.value }))} placeholder="993" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">IMAP User</label>
                <input type="text" value={form.imapUser} onChange={(e) => setForm((f) => ({ ...f, imapUser: e.target.value }))} placeholder={form.email || "you@company.com"} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">IMAP Password</label>
                <input type="password" value={form.imapPass} onChange={(e) => setForm((f) => ({ ...f, imapPass: e.target.value }))} placeholder="••••••••" className={inputClass} />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-surface-container border-t border-border-subtle px-6 py-4 flex justify-end gap-3">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={onAdd} disabled={adding || !form.email}>
            {adding ? <><span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>{editingAccount ? "Updating..." : "Adding..."}</> : <><span className="material-symbols-outlined text-sm mr-1">check</span>{editingAccount ? "Update" : "Add"}</>}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Test Email Modal ──────────────────────────────────────────────────────────

function TestEmailModal({ isOpen, onClose, accounts }: { isOpen: boolean; onClose: () => void; accounts: EmailAccount[] }) {
  const [testAccountId, setTestAccountId] = useState("");
  const [testToEmail, setTestToEmail] = useState("");
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container transition-all";

  const handleSendTestEmail = async () => {
    if (!testAccountId || !testToEmail) return;
    setTestSending(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/email-accounts/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: testAccountId, toEmail: testToEmail }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult({ ok: true, message: data.message || "Test email sent successfully!" });
      } else {
        setTestResult({ ok: false, message: data.error || "Failed to send test email" });
      }
    } catch {
      setTestResult({ ok: false, message: "Network error — could not reach the server" });
    } finally {
      setTestSending(false);
    }
  };

  useEffect(() => {
    if (isOpen && accounts.length > 0) {
      setTestAccountId(accounts[0].id);
    }
  }, [isOpen, accounts]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={onClose}>
      <div className="bg-surface-container border border-border-subtle rounded-xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">science</span>
            <h3 className="text-base font-semibold">Test Email Connection</h3>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-text-secondary">Send a test email to verify your SMTP configuration is working correctly.</p>

          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">From Account</label>
            <select value={testAccountId} onChange={(e) => setTestAccountId(e.target.value)} className={inputClass}>
              {accounts.map((acct) => (
                <option key={acct.id} value={acct.id}>{acct.email} ({acct.provider})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">Send Test Email To</label>
            <input type="email" value={testToEmail} onChange={(e) => setTestToEmail(e.target.value)} placeholder="recipient@example.com" className={inputClass} />
          </div>

          {testResult && (
            <div className={`flex items-start gap-2 p-3 rounded-lg text-sm ${testResult.ok ? "bg-green-500/10 border border-green-500/30 text-green-400" : "bg-red-500/10 border border-red-500/30 text-red-400"}`}>
              <span className="material-symbols-outlined text-sm mt-0.5">{testResult.ok ? "check_circle" : "error"}</span>
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-border-subtle flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={handleSendTestEmail} disabled={testSending || !testAccountId || !testToEmail}>
            {testSending ? <><span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>Sending...</> : <><span className="material-symbols-outlined text-sm mr-1">send</span>Send Test</>}
          </Button>
        </div>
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

// ── Email Templates Manager Component ────────────────────────────────────────

function EmailTemplatesManager({ showToast }: { showToast: (msg: string, variant: "success" | "info", icon: string) => void }) {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [formData, setFormData] = useState({
    template_name: '',
    subject: '',
    body: '',
    segment: 'all',
    is_active: true,
  });

  const fetchTemplates = async () => {
    try {
      const res = await fetch('/api/email-templates');
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates || []);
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
      const url = editingTemplate ? '/api/email-templates' : '/api/email-templates';
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingTemplate?.id,
          template_name: formData.template_name,
          subject: formData.subject,
          body: formData.body,
          segment: formData.segment,
          is_active: formData.is_active,
        }),
      });

      if (res.ok) {
        showToast(editingTemplate ? 'Template updated' : 'Template created', 'success', 'check_circle');
        setShowModal(false);
        setEditingTemplate(null);
        setFormData({ template_name: '', subject: '', body: '', segment: 'all', is_active: true });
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
    setFormData({
      template_name: template.template_name,
      subject: template.subject,
      body: template.body,
      segment: template.segment,
      is_active: template.is_active,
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
          <p className="text-xs text-text-secondary">Create and manage email templates for automated campaigns</p>
        </div>
        <Button size="sm" onClick={() => { setEditingTemplate(null); setFormData({ template_name: '', subject: '', body: '', segment: 'all', is_active: true }); setShowModal(true); }}>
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
          {templates.map((template) => (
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
                  <span className="material-symbols-outlined text-xs">segment</span>
                  {template.segment}
                </span>
                <Button variant="secondary" size="sm" onClick={() => handleEdit(template)} className="text-primary hover:text-primary-light">
                  <span className="material-symbols-outlined text-sm">edit</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => handleDeleteClick(template.id)} className="text-red-400 hover:text-red-300">
                  <span className="material-symbols-outlined text-sm">delete</span>
                </Button>
              </div>
            </div>
          ))}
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

      {/* Template Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => setShowModal(false)}>
          <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="bg-surface-container border-b border-border-subtle px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-xl">format_paint</span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{editingTemplate ? 'Edit Template' : 'New Template'}</h3>
                  <p className="text-xs text-text-secondary">Create a custom email template</p>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-140px)]">
              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Template Name</label>
                <input type="text" value={formData.template_name} onChange={(e) => setFormData({ ...formData, template_name: e.target.value })} placeholder="e.g., Daily Summary" className={inputClass} />
              </div>

              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Subject</label>
                <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} placeholder="Email subject line" className={inputClass} />
              </div>

              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Segment</label>
                <select value={formData.segment} onChange={(e) => setFormData({ ...formData, segment: e.target.value })} className={inputClass}>
                  <option value="all">All Users</option>
                  <option value="dormant">Dormant Users</option>
                  <option value="trial_expired">Trial Expiring</option>
                  <option value="at_risk_churn">At-Risk Churn</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-text-secondary font-medium mb-1.5">Email Body (HTML)</label>
                <textarea 
                  value={formData.body} 
                  onChange={(e) => setFormData({ ...formData, body: e.target.value })} 
                  rows={10} 
                  className={`${inputClass} font-mono text-xs`}
                  placeholder="<!DOCTYPE html>..."
                />
                <p className="text-[10px] text-text-secondary mt-1">Use HTML with placeholders like {'{user_name}'} and {'{leads_count}'}</p>
              </div>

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
            </div>

            <div className="bg-surface-container border-t border-border-subtle px-6 py-4 flex justify-end gap-3">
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
  const [activeTab, setActiveTab] = useState<'general' | 'email' | 'templates' | 'automation'>('general');
  const [userRole, setUserRole] = useState<string>('owner');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);
  const [showHelpPanel, setShowHelpPanel] = useState(false);

  // Email accounts state
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<EmailAccount | null>(null);
  const [form, setForm] = useState<NewAccountForm>(emptyForm);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);
  const [selectedEmailAccount, setSelectedEmailAccount] = useState<EmailAccount | null>(null);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState("professional");
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [replyCheckResult, setReplyCheckResult] = useState<{ checked: number; replies: number; message: string } | null>(null);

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

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  // Fetch email accounts
  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/email-accounts");
      if (res.ok) {
        const data = await res.json();
        setAccounts(Array.isArray(data) ? data : data.accounts ?? []);
      }
    } catch {
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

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
    if (tab === 'email') setActiveTab('email');
    
    const gmailConnected = searchParams.get('gmail_connected');
    const twitterConnected = searchParams.get('twitter_connected');
    const twitterError = searchParams.get('twitter_error');
    const telegramConnected = searchParams.get('telegram_connected');
    const telegramError = searchParams.get('telegram_error');
    const error = searchParams.get('error');
    
    if (gmailConnected === 'true') {
      setToast({ message: "Gmail connected successfully!", variant: "success", icon: "check_circle" });
      fetchAccounts();
      router.replace('/settings');
    } else if (twitterConnected === 'true') {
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
    } else if (error) {
      setToast({ message: `Gmail connection failed: ${error}`, variant: "info", icon: "error" });
      router.replace('/settings');
    }
  }, [searchParams, router, fetchAccounts]);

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
        if (data.emailTemplateStyle && data.emailTemplateStyle in TEMPLATE_STYLES) {
          setSelectedStyle(data.emailTemplateStyle);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch email accounts
  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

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
    router.push('/');
    router.refresh();
  };

  const handleAddAccount = async () => {
    if (!form.email || !form.provider) return;
    setAdding(true);
    try {
      const res = await fetch("/api/email-accounts", {
        method: editingAccount ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAccount?.id,
          email: form.email,
          provider: form.provider,
          smtpHost: form.smtpHost || undefined,
          smtpPort: form.smtpPort ? Number(form.smtpPort) : undefined,
          smtpUser: form.smtpUser || undefined,
          smtpPass: form.smtpPass || undefined,
          imapHost: form.imapHost || undefined,
          imapPort: form.imapPort ? Number(form.imapPort) : undefined,
          imapUser: form.imapUser || undefined,
          imapPass: form.imapPass || undefined,
        }),
      });
      if (res.ok) {
        setToast({ message: editingAccount ? "Email account updated" : "Email account added", variant: "success", icon: "check_circle" });
        setForm(emptyForm);
        setShowEmailModal(false);
        setEditingAccount(null);
        fetchAccounts();
      } else if (res.status === 409) {
        setToast({ message: "Email account already exists", variant: "info", icon: "info" });
      } else {
        setToast({ message: "Failed to save email account", variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "Failed to save email account", variant: "info", icon: "error" });
    } finally {
      setAdding(false);
    }
  };

  const handleEditAccount = (acct: EmailAccount) => {
    setEditingAccount(acct);
    setForm({
      email: acct.email,
      provider: acct.provider,
      smtpHost: acct.smtpHost || "",
      smtpPort: acct.smtpPort ? String(acct.smtpPort) : "",
      smtpUser: acct.smtpUser || "",
      smtpPass: "",
      imapHost: acct.imapHost || "",
      imapPort: acct.imapPort ? String(acct.imapPort) : "",
      imapUser: acct.imapUser || "",
      imapPass: "",
    });
    setShowEmailModal(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/email-accounts?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      if (res.ok) {
        setToast({ message: "Email account removed", variant: "success", icon: "delete" });
        setAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      }
    } catch {
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    try {
      const res = await fetch('/api/auth/gmail/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Gmail', variant: "info", icon: "error" });
      setConnectingGmail(false);
    }
  };

  const handleCheckReplies = async () => {
    setCheckingReplies(true);
    setReplyCheckResult(null);
    try {
      const res = await fetch("/api/email-accounts/check-replies", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setReplyCheckResult({ checked: data.checked, replies: data.replies, message: data.message });
      } else {
        setReplyCheckResult({ checked: 0, replies: 0, message: data.error || "Failed to check replies" });
      }
    } catch {
      setReplyCheckResult({ checked: 0, replies: 0, message: "Network error" });
    } finally {
      setCheckingReplies(false);
    }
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

  const handleStyleChange = (style: string) => {
    setSelectedStyle(style);
    fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailTemplateStyle: style }),
    }).catch(() => {});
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

      <ConfirmModal isOpen={!!deleteTarget} title="Delete Email Account" message={`Are you sure you want to remove ${deleteTarget?.email ?? "this account"}?`} confirmLabel="Delete" cancelLabel="Cancel" variant="danger" onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />

      <EmailAccountModal isOpen={showEmailModal} onClose={() => { setShowEmailModal(false); setForm(emptyForm); setEditingAccount(null); }} editingAccount={editingAccount} form={form} setForm={setForm} onAdd={handleAddAccount} adding={adding} showToast={showToast} />

      <TestEmailModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} accounts={accounts} />

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Settings</h1>
          <p className="text-text-secondary text-sm mt-1">Manage your account preferences and integrations</p>
        </div>
        <button onClick={() => setShowHelpPanel(true)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
          <span className="material-symbols-outlined text-xl">help</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} showTemplatesTab={userRole === 'admin'} />

      <div className="space-y-6">
        {/* General Tab */}
        {activeTab === 'general' && (
          <>
            {/* Account Section */}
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

             {/* Subscription & Billing */}
             <Link href="/settings/subscription">
               <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all">
                 <div className="flex items-center gap-3 min-w-0 flex-1">
                   <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                     <span className="material-symbols-outlined text-primary">payments</span>
                   </div>
                   <div className="min-w-0 flex-1">
                     <p className="text-sm font-semibold truncate">Subscription & Billing</p>
                     <p className="text-xs text-text-secondary truncate">Manage your plan and payment method</p>
                   </div>
                 </div>
                 <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
               </GlassCard>
             </Link>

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

              {/* LinkedIn Connection - Coming Soon */}
              <GlassCard className="opacity-75">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                    LinkedIn Connection
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
                    <span className="material-symbols-outlined text-xs">schedule</span>
                    Coming Soon
                  </span>
                </div>
                <p className="text-xs text-text-secondary mb-4">
                  Connect your LinkedIn account to automatically enrich leads with professional data and track their activity.
                </p>
                <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-text-secondary">LinkedIn Integration</p>
                      <p className="text-xs text-text-secondary/60">Feature coming in a future update</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled
                    className="bg-[#0077B5]/50 text-white/70 cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-sm">schedule</span>
                    <span className="hidden sm:inline ml-1">Coming Soon</span>
                  </Button>
                </div>
              </GlassCard>

              {/* Twitter/X Connection */}
              <GlassCard>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                    Twitter/X Connection
                  </h2>
                  {twitterAccount ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
                      <span className="material-symbols-outlined text-xs">check_circle</span>
                      Connected
                    </span>
                   ) : (
                     <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
                       <span className="material-symbols-outlined text-xs">add_circle</span>
                       Not Connected
                     </span>
                   )}
                </div>
                <p className="text-xs text-text-secondary mb-4">
                  Connect your Twitter/X account to enable Twitter automation in workflows.
                </p>

                {twitterAccount ? (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-success/30 bg-success/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">@{twitterAccount.username || 'Twitter Account'}</p>
                        <p className="text-xs text-text-secondary">Twitter/X Integration</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDisconnectTwitter()}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
                      title="Disconnect Twitter"
                      aria-label="Disconnect Twitter account"
                    >
                      <span className="material-symbols-outlined text-lg">link_off</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">Connect Twitter/X</p>
                        <p className="text-xs text-text-secondary">Enable Twitter automation</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={handleConnectTwitter}
                      disabled={connectingTwitter}
                      className="bg-[#1DA1F2] hover:bg-[#1DA1F2]/90 text-white"
                    >
                      {connectingTwitter ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                          <span className="hidden sm:inline ml-1">Connecting...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm">link</span>
                          <span className="hidden sm:inline ml-1">Connect</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </GlassCard>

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
                <Toggle enabled={settings.darkMode !== 'false'} onChange={(v) => {
                  update('darkMode', String(v));
                  toggleTheme(v);
                }} />
              </div>
            </GlassCard>

             {/* Audit Log */}
             <Link href="/settings/audit-log">
               <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all cursor-pointer">
                 <div className="flex items-center gap-3 min-w-0 flex-1">
                   <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-secondary/10 flex items-center justify-center">
                     <span className="material-symbols-outlined text-secondary">history</span>
                   </div>
                   <div className="min-w-0 flex-1">
                     <p className="text-sm font-semibold truncate">Audit Log</p>
                     <p className="text-xs text-text-secondary truncate">Track all actions and changes in your workspace</p>
                   </div>
                 </div>
                 <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
               </GlassCard>
             </Link>

             {/* Approval Queue */}
             <Link href="/settings/automation">
               <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all cursor-pointer">
                 <div className="flex items-center gap-3 min-w-0 flex-1">
                   <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-tertiary/10 flex items-center justify-center">
                     <span className="material-symbols-outlined text-tertiary">approval</span>
                   </div>
                   <div className="min-w-0 flex-1">
                     <p className="text-sm font-semibold truncate">Approval Queue</p>
                     <p className="text-xs text-text-secondary truncate">Review and manage pending approval requests</p>
                   </div>
                 </div>
                 <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
               </GlassCard>
             </Link>

             {/* Telegram */}
             <GlassCard>
               <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                 <span className="material-symbols-outlined text-[#2AABEE] text-lg">send</span>
                 Telegram Notifications
               </h2>
               
               {/* Connection Status */}
               {checkingTelegramStatus ? (
                 <div className="flex items-center justify-center py-8">
                   <span className="material-symbols-outlined animate-spin text-[#2AABEE] text-2xl">progress_activity</span>
                 </div>
               ) : telegramConnected ? (
                 <div className="space-y-4">
                   <div className="flex items-center gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
                     <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0">
                       <span className="material-symbols-outlined text-success text-2xl">check_circle</span>
                     </div>
                     <div className="flex-1 min-w-0">
                       <p className="text-sm font-semibold text-text-primary">Connected to Telegram</p>
                       <p className="text-xs text-text-secondary">
                         {telegramUsername ? `@${telegramUsername}` : 'Your Telegram account'}
                         {telegramConnectedAt && ` • Connected ${new Date(telegramConnectedAt).toLocaleDateString()}`}
                       </p>
                     </div>
                     <div className="flex items-center gap-2 flex-shrink-0">
                       <Button
                         variant="secondary"
                         size="sm"
                         onClick={checkTelegramStatus}
                         title="Verify connection"
                       >
                         <span className="material-symbols-outlined text-sm">sync</span>
                       </Button>
                       <Button
                         variant="secondary"
                         size="sm"
                         onClick={handleDisconnectTelegram}
                         className="text-red-400 hover:text-red-300"
                         title="Disconnect"
                       >
                         <span className="material-symbols-outlined text-sm">link_off</span>
                       </Button>
                     </div>
                   </div>

                   <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                     <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                       <span className="material-symbols-outlined text-xs">info</span>
                       What you'll receive
                     </h4>
                     <ul className="space-y-1 text-xs text-text-secondary">
                       <li className="flex items-center gap-2">
                         <span className="material-symbols-outlined text-success text-sm">check</span>
                         New leads captured
                       </li>
                       <li className="flex items-center gap-2">
                         <span className="material-symbols-outlined text-success text-sm">check</span>
                         High-intent lead alerts
                       </li>
                       <li className="flex items-center gap-2">
                         <span className="material-symbols-outlined text-success text-sm">check</span>
                         Email replies detected
                       </li>
                       <li className="flex items-center gap-2">
                         <span className="material-symbols-outlined text-success text-sm">check</span>
                         Sequence completions
                       </li>
                     </ul>
                   </div>

                   <a
                     href={`https://t.me/${botHandle?.replace(/^@/, '') || 'leadflowx_bot'}`}
                     target="_blank"
                     rel="noopener noreferrer"
                     className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2AABEE] text-white text-sm font-medium hover:bg-[#229ED9] transition-colors"
                   >
                     <span className="material-symbols-outlined text-sm">chat</span>
                     <span>Open Bot in Telegram</span>
                   </a>
                 </div>
               ) : telegramPending ? (
                 <div className="space-y-4">
                   <div className="flex items-center gap-3 p-4 rounded-lg bg-warning/10 border border-warning/20">
                     <div className="w-12 h-12 rounded-full bg-warning/20 flex items-center justify-center flex-shrink-0">
                       <span className="material-symbols-outlined text-warning text-2xl animate-pulse">sync</span>
                     </div>
                     <div className="flex-1 min-w-0">
                       <p className="text-sm font-semibold text-text-primary">Waiting for Connection</p>
                       <p className="text-xs text-text-secondary">Open Telegram and start the bot to complete setup</p>
                     </div>
                   </div>
                   
                   <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                     <h4 className="text-sm font-semibold text-text-primary mb-2">Steps to connect:</h4>
                     <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                       <li>Click "Open Telegram" below</li>
                       <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> in the chat</li>
                       <li>Your connection will be confirmed automatically</li>
                     </ol>
                   </div>

                   <div className="flex gap-2">
                     <Button
                       variant="secondary"
                       size="sm"
                       onClick={checkTelegramStatus}
                       className="flex-1"
                     >
                       <span className="material-symbols-outlined text-sm mr-1">sync</span>
                       Check Status
                     </Button>
                     <Button
                       variant="secondary"
                       size="sm"
                       onClick={handleDisconnectTelegram}
                       className="text-red-400 hover:text-red-300"
                     >
                       Cancel
                     </Button>
                   </div>
                 </div>
               ) : (
                 <div className="space-y-4">
                   {/* Not connected state */}
                   <div className="flex items-center gap-3 p-4 rounded-lg bg-[#2AABEE]/10 border border-[#2AABEE]/20">
                     <div className="w-12 h-12 rounded-full bg-[#2AABEE]/20 flex items-center justify-center flex-shrink-0">
                       <span className="material-symbols-outlined text-[#2AABEE] text-2xl">smart_toy</span>
                     </div>
                     <div>
                       <p className="text-sm font-semibold text-text-primary">Get Instant Notifications</p>
                       <p className="text-xs text-text-secondary mt-1">Receive alerts about leads and replies directly on Telegram</p>
                     </div>
                   </div>

                   <Button
                     onClick={handleConnectTelegram}
                     disabled={connectingTelegram}
                     className="w-full bg-[#2AABEE] hover:bg-[#229ED9] text-white shadow-lg shadow-[#2AABEE]/25"
                   >
                     {connectingTelegram ? (
                       <>
                         <span className="material-symbols-outlined text-sm animate-spin mr-2">progress_activity</span>
                         Connecting...
                       </>
                     ) : (
                       <>
                         <span className="material-symbols-outlined text-sm mr-2">smart_toy</span>
                         Connect Telegram
                       </>
                     )}
                   </Button>

                   {/* Manual Chat ID option */}
                   <div className="relative">
                     <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center">
                       <div className="w-full border-t border-border-subtle"></div>
                     </div>
                     <div className="relative flex justify-center">
                       <span className="px-3 bg-surface-container text-xs text-text-secondary">or enter manually</span>
                     </div>
                   </div>

                   <div className="space-y-2">
                     <p className="text-xs text-text-secondary">
                       Already started the bot? Enter your Chat ID below:
                     </p>
                     <div className="flex gap-2">
                       <input
                         type="text"
                         value={newChatId}
                         onChange={(e) => setNewChatId(e.target.value)}
                         placeholder="Your Telegram Chat ID"
                         className={`${inputClass} flex-1`}
                       />
                       <Button
                         size="sm"
                         onClick={handleAddChatId}
                         disabled={addingChatId || !newChatId.trim()}
                       >
                         {addingChatId ? (
                           <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                         ) : (
                           <span className="material-symbols-outlined text-sm">add</span>
                         )}
                       </Button>
                     </div>
                     <p className="text-[10px] text-text-secondary/60">
                       💡 Send <code className="bg-surface-container-high px-1 rounded">/start</code> to the bot to get your Chat ID
                     </p>
                   </div>

                   <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                     <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                       <span className="material-symbols-outlined text-xs">info</span>
                       How to connect
                     </h4>
                     <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                       <li>Click "Connect Telegram" above, or</li>
                       <li>Open Telegram and search for the bot</li>
                       <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> to get your Chat ID</li>
                       <li>Enter the Chat ID in the field above</li>
                     </ol>
                   </div>
                 </div>
              )}
            </GlassCard>
            </div>

            {/* Integrations Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-tertiary text-lg">link</span>
                <h2 className="text-sm font-semibold text-text-primary">Integrations</h2>
              </div>

              {/* LinkedIn Connection - Coming Soon */}
              <GlassCard className="opacity-75">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                    LinkedIn Connection
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-warning/15 text-warning border border-warning/30">
                    <span className="material-symbols-outlined text-xs">schedule</span>
                    Coming Soon
                  </span>
                </div>
                <p className="text-xs text-text-secondary mb-4">
                  Connect your LinkedIn account to automatically enrich leads with professional data and track their activity.
                </p>
                <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-text-secondary">LinkedIn Integration</p>
                      <p className="text-xs text-text-secondary/60">Feature coming in a future update</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled
                    className="bg-[#0077B5]/50 text-white/70 cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-sm">schedule</span>
                    <span className="hidden sm:inline ml-1">Coming Soon</span>
                  </Button>
                </div>
              </GlassCard>

              {/* Twitter/X Connection */}
              <GlassCard>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                    Twitter/X Connection
                  </h2>
                  {twitterAccount ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-success/15 text-success border border-success/30">
                      <span className="material-symbols-outlined text-xs">check_circle</span>
                      Connected
                    </span>
                   ) : (
                     <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-surface-container/50 text-text-secondary">
                       <span className="material-symbols-outlined text-xs">add_circle</span>
                       Not Connected
                     </span>
                   )}
                </div>
                <p className="text-xs text-text-secondary mb-4">
                  Connect your Twitter/X account to enable Twitter automation in workflows.
                </p>

                {twitterAccount ? (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-success/30 bg-success/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">@{twitterAccount.username || 'Twitter Account'}</p>
                        <p className="text-xs text-text-secondary">Twitter/X Integration</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDisconnectTwitter()}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
                      title="Disconnect Twitter"
                      aria-label="Disconnect Twitter account"
                    >
                      <span className="material-symbols-outlined text-lg">link_off</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-text-primary">Connect Twitter/X</p>
                        <p className="text-xs text-text-secondary">Enable Twitter automation</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={handleConnectTwitter}
                      disabled={connectingTwitter}
                      className="bg-[#1DA1F2] hover:bg-[#1DA1F2]/90 text-white"
                    >
                      {connectingTwitter ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                          <span className="hidden sm:inline ml-1">Connecting...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm">link</span>
                          <span className="hidden sm:inline ml-1">Connect</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </GlassCard>

              {/* Telegram */}
              <GlassCard>
                <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#2AABEE] text-lg">send</span>
                  Telegram Notifications
                </h2>
                
                {/* Connection Status */}
                {checkingTelegramStatus ? (
                  <div className="flex items-center justify-center py-8">
                    <span className="material-symbols-outlined animate-spin text-[#2AABEE] text-2xl">progress_activity</span>
                  </div>
                ) : telegramConnected ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-success/10 border border-success/20">
                      <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-success text-2xl">check_circle</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-text-primary">Connected to Telegram</p>
                        <p className="text-xs text-text-secondary">
                          {telegramUsername ? `@${telegramUsername}` : 'Your Telegram account'}
                          {telegramConnectedAt && ` • Connected ${new Date(telegramConnectedAt).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={checkTelegramStatus}
                          title="Verify connection"
                        >
                          <span className="material-symbols-outlined text-sm">sync</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleDisconnectTelegram}
                          className="text-red-400 hover:text-red-300"
                          title="Disconnect"
                        >
                          <span className="material-symbols-outlined text-sm">link_off</span>
                        </Button>
                      </div>
                    </div>

                    <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                      <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                        <span className="material-symbols-outlined text-xs">info</span>
                        What you'll receive
                      </h4>
                      <ul className="space-y-1 text-xs text-text-secondary">
                        <li className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-success text-sm">check</span>
                          New leads captured
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-success text-sm">check</span>
                          High-intent lead alerts
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-success text-sm">check</span>
                          Email replies detected
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-success text-sm">check</span>
                          Sequence completions
                        </li>
                      </ul>
                    </div>

                    <a
                      href={`https://t.me/${botHandle?.replace(/^@/, '') || 'leadflowx_bot'}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2AABEE] text-white text-sm font-medium hover:bg-[#229ED9] transition-colors"
                    >
                      <span className="material-symbols-outlined text-sm">chat</span>
                      <span>Open Bot in Telegram</span>
                    </a>
                  </div>
                ) : telegramPending ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-warning/10 border border-warning/20">
                      <div className="w-12 h-12 rounded-full bg-warning/20 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-warning text-2xl animate-pulse">sync</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-text-primary">Waiting for Connection</p>
                        <p className="text-xs text-text-secondary">Open Telegram and start the bot to complete setup</p>
                      </div>
                    </div>
                    
                    <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                      <h4 className="text-sm font-semibold text-text-primary mb-2">Steps to connect:</h4>
                      <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                        <li>Click "Open Telegram" below</li>
                        <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> in the chat</li>
                        <li>Your connection will be confirmed automatically</li>
                      </ol>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={checkTelegramStatus}
                        className="flex-1"
                      >
                        <span className="material-symbols-outlined text-sm mr-1">sync</span>
                        Check Status
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleDisconnectTelegram}
                        className="text-red-400 hover:text-red-300"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Not connected state */}
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-[#2AABEE]/10 border border-[#2AABEE]/20">
                      <div className="w-12 h-12 rounded-full bg-[#2AABEE]/20 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-[#2AABEE] text-2xl">smart_toy</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text-primary">Get Instant Notifications</p>
                        <p className="text-xs text-text-secondary mt-1">Receive alerts about leads and replies directly on Telegram</p>
                      </div>
                    </div>

                    <Button
                      onClick={handleConnectTelegram}
                      disabled={connectingTelegram}
                      className="w-full bg-[#2AABEE] hover:bg-[#229ED9] text-white shadow-lg shadow-[#2AABEE]/25"
                    >
                      {connectingTelegram ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin mr-2">progress_activity</span>
                          Connecting...
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm mr-2">smart_toy</span>
                          Connect Telegram
                        </>
                      )}
                    </Button>

                    {/* Manual Chat ID option */}
                    <div className="relative">
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center">
                        <div className="w-full border-t border-border-subtle"></div>
                      </div>
                      <div className="relative flex justify-center">
                        <span className="px-3 bg-surface-container text-xs text-text-secondary">or enter manually</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-text-secondary">
                        Already started the bot? Enter your Chat ID below:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newChatId}
                          onChange={(e) => setNewChatId(e.target.value)}
                          placeholder="Your Telegram Chat ID"
                          className={`${inputClass} flex-1`}
                        />
                        <Button
                          size="sm"
                          onClick={handleAddChatId}
                          disabled={addingChatId || !newChatId.trim()}
                        >
                          {addingChatId ? (
                            <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                          ) : (
                            <span className="material-symbols-outlined text-sm">add</span>
                          )}
                        </Button>
                      </div>
                      <p className="text-[10px] text-text-secondary/60">
                        💡 Send <code className="bg-surface-container-high px-1 rounded">/start</code> to the bot to get your Chat ID
                      </p>
                    </div>

                    <div className="p-4 rounded-lg bg-surface-container/40 border border-border-subtle">
                      <h4 className="text-sm font-semibold text-text-primary mb-2 flex items-center gap-2">
                        <span className="material-symbols-outlined text-xs">info</span>
                        How to connect
                      </h4>
                      <ol className="space-y-2 text-xs text-text-secondary list-decimal list-inside">
                        <li>Click "Connect Telegram" above, or</li>
                        <li>Open Telegram and search for the bot</li>
                        <li>Send <code className="bg-surface-container-high px-1 rounded text-[#2AABEE]">/start</code> to get your Chat ID</li>
                        <li>Enter the Chat ID in the field above</li>
                      </ol>
                    </div>
                  </div>
                )}
              </GlassCard>
            </div>

            {/* Preferences Section */}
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
                  <Toggle enabled={settings.darkMode !== 'false'} onChange={(v) => {
                    update('darkMode', String(v));
                    toggleTheme(v);
                  }} />
                </div>
              </GlassCard>
            </div>

            {/* Tools Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-primary text-lg">build</span>
                <h2 className="text-sm font-semibold text-text-primary">Tools</h2>
              </div>

              {/* Audit Log */}
              <Link href="/settings/audit-log">
                <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all cursor-pointer">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-secondary">history</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">Audit Log</p>
                      <p className="text-xs text-text-secondary truncate">Track all actions and changes in your workspace</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
                </GlassCard>
              </Link>

              {/* Approval Queue */}
              <Link href="/settings/automation">
                <GlassCard className="flex items-center justify-between gap-3 hover:border-primary/20 transition-all cursor-pointer">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-tertiary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-tertiary">approval</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">Approval Queue</p>
                      <p className="text-xs text-text-secondary truncate">Review and manage pending approval requests</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-text-secondary flex-shrink-0">chevron_right</span>
                </GlassCard>
              </Link>
            </div>
          </>
        )}

        {/* Email Tab */}
        {activeTab === 'email' && (
          <>
            {/* Email Accounts */}
            <GlassCard>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-lg">mail</span>
                  Email Accounts
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {accounts.length > 0 && (
                    <>
                      <Button variant="secondary" size="sm" onClick={handleCheckReplies} disabled={checkingReplies}>
                        <span className={`material-symbols-outlined text-sm ${checkingReplies ? "animate-spin" : ""}`}>{checkingReplies ? "progress_activity" : "inbox"}</span>
                        {checkingReplies ? "Checking..." : "Check Replies"}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setShowTestModal(true)}>
                        <span className="material-symbols-outlined text-sm">science</span>
                        Test
                      </Button>
                    </>
                  )}
                  <Button size="sm" onClick={() => { setForm(emptyForm); setEditingAccount(null); setShowEmailModal(true); }}>
                    <span className="material-symbols-outlined text-sm">add</span>
                    Add Account
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleConnectGmail} disabled={connectingGmail}>
                    <span className="material-symbols-outlined text-sm">mail</span>
                    {connectingGmail ? "Connecting..." : "Connect Gmail"}
                  </Button>
                </div>
              </div>

              {loadingAccounts ? (
                <div className="flex items-center justify-center py-8">
                  <span className="material-symbols-outlined animate-spin text-text-secondary">progress_activity</span>
                </div>
              ) : accounts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <span className="material-symbols-outlined text-4xl text-text-secondary/40 mb-3">mail_off</span>
                  <p className="text-sm text-text-secondary">No email accounts connected</p>
                  <p className="text-xs text-text-secondary/60 mt-1">Add an account to start sending outreach emails</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {accounts.map((acct) => {
                    // Truncate email for mobile display
                    const emailParts = acct.email.split('@');
                    const localPart = emailParts[0];
                    const domain = emailParts[1] || '';
                    const truncatedEmail = localPart.length > 12 
                      ? `${localPart.slice(0, 10)}...@${domain}` 
                      : acct.email;
                    
                    return (
                      <div 
                        key={acct.id} 
                        className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-surface-container/30 hover:bg-surface-container/50 transition-colors cursor-pointer"
                        onClick={() => setSelectedEmailAccount(acct)}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <span className="material-symbols-outlined text-primary text-sm">mail</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate sm:hidden" title={acct.email}>{truncatedEmail}</p>
                            <p className="text-sm font-medium truncate hidden sm:block">{acct.email}</p>
                            <p className="text-xs text-text-secondary capitalize">{acct.provider}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                          <Button variant="secondary" size="sm" onClick={() => handleEditAccount(acct)} className="text-primary hover:text-primary-light hover:border-primary/40">
                            <span className="material-symbols-outlined text-sm">edit</span>
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(acct)} className="text-red-400 hover:text-red-300 hover:border-red-400/40">
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>

            {/* Email Account Detail Modal */}
            {selectedEmailAccount && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => setSelectedEmailAccount(null)}>
                <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
                  <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary text-xl">mail</span>
                      </div>
                      <div>
                        <h3 className="text-base font-semibold">Email Account</h3>
                        <p className="text-xs text-text-secondary capitalize">{selectedEmailAccount.provider}</p>
                      </div>
                    </div>
                    <button onClick={() => setSelectedEmailAccount(null)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                      <span className="material-symbols-outlined text-xl">close</span>
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-xs text-text-secondary mb-1">Email Address</p>
                      <p className="text-sm font-medium text-text-primary break-all">{selectedEmailAccount.email}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                        <p className="text-xs text-text-secondary mb-1">Provider</p>
                        <p className="text-sm font-medium capitalize">{selectedEmailAccount.provider}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                        <p className="text-xs text-text-secondary mb-1">SMTP Port</p>
                        <p className="text-sm font-medium">{selectedEmailAccount.smtpPort || '—'}</p>
                      </div>
                    </div>

                    {selectedEmailAccount.smtpHost && (
                      <div className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                        <p className="text-xs text-text-secondary mb-1">SMTP Host</p>
                        <p className="text-sm font-medium font-mono">{selectedEmailAccount.smtpHost}</p>
                      </div>
                    )}

                    {selectedEmailAccount.imapHost && (
                      <div className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                        <p className="text-xs text-text-secondary mb-1">IMAP Host</p>
                        <p className="text-sm font-medium font-mono">{selectedEmailAccount.imapHost}</p>
                      </div>
                    )}

                    <div className="flex items-center gap-2 p-3 rounded-lg bg-success/5 border border-success/20">
                      <span className="material-symbols-outlined text-success text-lg">check_circle</span>
                      <p className="text-sm text-success">Account connected and ready</p>
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-border-subtle flex justify-end gap-3">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedEmailAccount(null)}>Close</Button>
                    <Button size="sm" onClick={() => {
                      setSelectedEmailAccount(null);
                      handleEditAccount(selectedEmailAccount);
                    }}>
                      <span className="material-symbols-outlined text-sm mr-1">edit</span>
                      Edit
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Reply Check Result */}
            {replyCheckResult && (
              <GlassCard>
                <div className={`flex items-start gap-3 p-3 rounded-lg ${replyCheckResult.replies > 0 ? "bg-tertiary/5 border border-tertiary/20" : "bg-surface-container/50 border border-border-subtle"}`}>
                  <span className={`material-symbols-outlined text-lg mt-0.5 ${replyCheckResult.replies > 0 ? "text-tertiary" : "text-text-secondary"}`}>
                    {replyCheckResult.replies > 0 ? "mark_email_read" : "inbox"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-text-primary">{replyCheckResult.message}</p>
                    <p className="text-xs text-text-secondary mt-0.5">{replyCheckResult.checked} email(s) scanned</p>
                  </div>
                  <button onClick={() => setReplyCheckResult(null)} className="text-text-secondary hover:text-text-primary shrink-0">
                    <span className="material-symbols-outlined text-sm">close</span>
                  </button>
                </div>
              </GlassCard>
            )}

            {/* Template Style */}
            <GlassCard>
              <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">palette</span>
                Template Style
              </h2>
              <p className="text-xs text-text-secondary mb-4">Choose a visual style for your outreach emails.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(TEMPLATE_STYLES).map(([key, style]) => {
                  const isSelected = selectedStyle === key;
                  return (
                    <button key={key} onClick={() => handleStyleChange(key)} className={`text-left rounded-xl border-2 transition-all duration-200 overflow-hidden cursor-pointer ${isSelected ? "border-primary shadow-lg shadow-primary/10" : "border-border-subtle hover:border-text-secondary/40"}`}>
                      <div className="p-3" style={{ background: "#f4f4f7" }}>
                        <div className="rounded-md overflow-hidden" style={{ background: style.colors.bg }}>
                          <div className="px-3 py-2" style={{ background: style.colors.header }}>
                            <span className="text-[10px] font-bold text-white tracking-tight">LeadFlowX</span>
                          </div>
                          <div className="px-3 py-2 space-y-1.5">
                            <div className="h-1.5 rounded-full w-3/4" style={{ background: style.colors.accent, opacity: 0.25 }} />
                            <div className="h-1 rounded-full w-full bg-gray-200" />
                            <div className="h-1 rounded-full w-5/6 bg-gray-200" />
                            <div className="mt-2 inline-block px-2 py-0.5 rounded text-[8px] font-semibold text-white" style={{ background: style.colors.accent }}>CTA Button</div>
                          </div>
                        </div>
                      </div>
                      <div className="px-3 py-2 bg-surface-container/40">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">{style.name}</p>
                          {isSelected && <span className="material-symbols-outlined text-primary text-sm">check_circle</span>}
                        </div>
                        <p className="text-[11px] text-text-secondary leading-tight mt-0.5">{style.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </GlassCard>
          </>
        )}

        {/* Automation Tab */}
        {activeTab === 'automation' && (
          <GlassCard>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-lg">smart_toy</span>
                  AI Automation & Human Review
                </h2>
                <p className="text-xs text-text-secondary mt-1">Configure how LeadFlowX handles automated actions and approvals.</p>
              </div>
            </div>
            
            <div className="space-y-4">
              {/* Quick Settings Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-secondary text-lg">auto_awesome</span>
                    <span className="text-sm font-medium">Auto-Enrich</span>
                  </div>
                  <p className="text-xs text-text-secondary">Automatically enrich new leads with AI</p>
                </div>
                <div className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-secondary text-lg">score</span>
                    <span className="text-sm font-medium">Auto-Score</span>
                  </div>
                  <p className="text-xs text-text-secondary">Calculate intent scores automatically</p>
                </div>
                <div className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-tertiary text-lg">rate_review</span>
                    <span className="text-sm font-medium">Email Approval</span>
                  </div>
                  <p className="text-xs text-text-secondary">Require approval before sending emails</p>
                </div>
                <div className="p-4 rounded-xl bg-surface-container/50 border border-border-subtle">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-tertiary text-lg">approval</span>
                    <span className="text-sm font-medium">Pending Approvals</span>
                  </div>
                  <p className="text-xs text-text-secondary">Review queued approval requests</p>
                </div>
              </div>

              {/* Link to full settings */}
              <Link href="/settings/automation">
                <div className="flex items-center justify-between p-4 rounded-xl bg-primary/5 border border-primary/20 hover:border-primary/40 transition-colors cursor-pointer">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary">tune</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">Open Full Automation Settings</p>
                      <p className="text-xs text-text-secondary">Configure all automation options, approval thresholds, and presets</p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-text-secondary">chevron_right</span>
                </div>
              </Link>
            </div>
          </GlassCard>
        )}

        {/* Templates Tab */}
        {activeTab === 'templates' && (
          <EmailTemplatesManager showToast={showToast} />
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

      {/* Help Panel */}
      <HelpPanel isOpen={showHelpPanel} onClose={() => setShowHelpPanel(false)} />
    </div>
  );
}
