"use client";

import Link from 'next/link';
import { useRouter } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { createClient } from "@/lib/supabase/client";

interface Settings {
  autoEnrich: boolean;
  autoScore: boolean;
  autoDraft: boolean;
  autoSequence: boolean;
  highIntentThreshold: number;
  mediumIntentThreshold: number;
  lowIntentThreshold: number;
  highIntentTarget: number;
  enrichmentRateTarget: number;
  pushNotifications: boolean;
  darkMode: boolean;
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
  autoEnrich: true,
  autoScore: true,
  autoDraft: true,
  autoSequence: false,
  highIntentThreshold: 70,
  mediumIntentThreshold: 40,
  lowIntentThreshold: 20,
  highIntentTarget: 50,
  enrichmentRateTarget: 80,
  pushNotifications: true,
  darkMode: true,
  notifyEmailReply: true,
  notifyPositiveReply: true,
  notifyNegativeReply: false,
  notifySequenceComplete: true,
  notifyDailyDigest: false,
};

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

// ── Tab Switcher ─────────────────────────────────────────────────────────────

function TabSwitcher({ activeTab, onTabChange }: { activeTab: 'general' | 'email'; onTabChange: (tab: 'general' | 'email') => void }) {
  return (
    <div className="flex items-center justify-center mb-6">
      <div className="inline-flex items-center bg-surface-container/60 rounded-full p-1 border border-border-subtle shadow-sm">
        <button
          onClick={() => onTabChange('general')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 ${
            activeTab === 'general'
              ? 'bg-primary text-white shadow-lg shadow-primary/25'
              : 'text-text-secondary hover:text-text-primary hover:bg-surface-container/80'
          }`}
        >
          <span className="material-symbols-outlined text-lg">settings</span>
          General
        </button>
        <button
          onClick={() => onTabChange('email')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-300 ${
            activeTab === 'email'
              ? 'bg-primary text-white shadow-lg shadow-primary/25'
              : 'text-text-secondary hover:text-text-primary hover:bg-surface-container/80'
          }`}
        >
          <span className="material-symbols-outlined text-lg">mail</span>
          Email
        </button>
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
              </div>
            </div>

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

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Settings saved successfully");
  const [saving, setSaving] = useState(false);

  // Telegram state
  const [telegramChatIds, setTelegramChatIds] = useState<string[]>([]);
  const [botHandle, setBotHandle] = useState("");
  const [newChatId, setNewChatId] = useState("");
  const [addingChatId, setAddingChatId] = useState(false);
  const [loadingTelegram, setLoadingTelegram] = useState(true);
  const [showManualSetup, setShowManualSetup] = useState(false);

  // Webhook URL state
  const [webhookSecret, setWebhookSecret] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [showWebhookDocs, setShowWebhookDocs] = useState(false);

  // LinkedIn state
  const [linkedinAccount, setLinkedinAccount] = useState<{ id: string; email: string } | null>(null);
  const [connectingLinkedin, setConnectingLinkedin] = useState(false);
  const [linkedinConnections, setLinkedinConnections] = useState<any[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [searchParams, setSearchParams] = useState<{ linkedin_connected?: string; linkedin_error?: string }>({});
  const [showConnections, setShowConnections] = useState(false);

  // Twitter state
  const [twitterAccount, setTwitterAccount] = useState<{ id: string; username: string } | null>(null);
  const [connectingTwitter, setConnectingTwitter] = useState(false);
  const [twitterFollowers, setTwitterFollowers] = useState<any[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [showTwitterFollowers, setShowTwitterFollowers] = useState(false);

  const fetchSettings = useCallback(async () => {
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
            <div className="flex items-center justify-between">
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
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={onAdd} disabled={adding || !form.email}>
            {adding ? <><span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>{editingAccount ? "Updating..." : "Adding..."}</> : <><span className="material-symbols-outlined text-sm mr-1">check</span>{editingAccount ? "Update Account" : "Add Account"}</>}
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
              <span className="material-symbols-outlined text-base mt-0.5">{testResult.ok ? "check_circle" : "error"}</span>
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

// ── Main Settings Page ────────────────────────────────────────────────────────

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'general' | 'email'>('general');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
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

  // Fetch email accounts - defined first to avoid hoisting issues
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

  // Check for tab param from URL
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'email') setActiveTab('email');
    
    const gmailConnected = searchParams.get('gmail_connected');
    const error = searchParams.get('error');
    if (gmailConnected === 'true') {
      setToast({ message: "Gmail connected successfully!", variant: "success", icon: "check_circle" });
      fetchAccounts();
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
        setSettings({
          autoEnrich: data.autoEnrich ?? defaultSettings.autoEnrich,
          autoScore: data.autoScore ?? defaultSettings.autoScore,
          autoDraft: data.autoDraft ?? defaultSettings.autoDraft,
          autoSequence: data.autoSequence ?? defaultSettings.autoSequence,
          highIntentThreshold: data.highIntentThreshold ?? defaultSettings.highIntentThreshold,
          mediumIntentThreshold: data.mediumIntentThreshold ?? defaultSettings.mediumIntentThreshold,
          lowIntentThreshold: data.lowIntentThreshold ?? defaultSettings.lowIntentThreshold,
          highIntentTarget: data.highIntentTarget ?? defaultSettings.highIntentTarget,
          enrichmentRateTarget: data.enrichmentRateTarget ?? defaultSettings.enrichmentRateTarget,
          pushNotifications: data.pushNotifications ?? defaultSettings.pushNotifications,
          darkMode: data.darkMode ?? defaultSettings.darkMode,
          notifyEmailReply: data.notifyEmailReply ?? defaultSettings.notifyEmailReply,
          notifyPositiveReply: data.notifyPositiveReply ?? defaultSettings.notifyPositiveReply,
          notifyNegativeReply: data.notifyNegativeReply ?? defaultSettings.notifyNegativeReply,
          notifySequenceComplete: data.notifySequenceComplete ?? defaultSettings.notifySequenceComplete,
          notifyDailyDigest: data.notifyDailyDigest ?? defaultSettings.notifyDailyDigest,
        });
        if (data.emailTemplateStyle && data.emailTemplateStyle in TEMPLATE_STYLES) {
          setSelectedStyle(data.emailTemplateStyle);
        }
      })
      .catch(() => {});
  }, []);

  // Auto-save settings with debounce
  const saveSettings = useCallback(async (newSettings: Settings, newStyle?: string) => {
    setSaveStatus('saving');
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newSettings, emailTemplateStyle: newStyle || selectedStyle }),
      });
      if (res.ok) {
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('saved'), 2000);
      } else {
        setSaveStatus('unsaved');
      }
    } catch {
      setSaveStatus('unsaved');
    } finally {
      setSaving(false);
    }
  }, [selectedStyle]);

  // Debounced auto-save
  useEffect(() => {
    const timer = setTimeout(() => {
      if (saveStatus === 'unsaved') {
        saveSettings(settings);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [settings, saveStatus, saveSettings]);

  // Update settings helper with auto-save
  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaveStatus('unsaved');
  };

  // Initial fetch of email accounts
  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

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

  // Handle logout
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
    } catch {
      setToast({ message: "Failed to sign out", variant: "info", icon: "error" });
    }
  };

  // Email account handlers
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

  // Telegram handlers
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
    saveSettings(settings, style);
  };

  const showToast = (message: string, variant: "success" | "info", icon: string) => {
    setToast({ message, variant, icon });
  };

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  return (
    <div className="max-w-4xl mx-auto animate-fade-in px-3 sm:px-4 py-4 sm:py-6 pb-20 sm:pb-6">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      <ConfirmModal isOpen={!!deleteTarget} title="Delete Email Account" message={`Are you sure you want to remove ${deleteTarget?.email ?? "this account"}?`} confirmLabel="Delete" cancelLabel="Cancel" variant="danger" onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)} />

      <EmailAccountModal isOpen={showEmailModal} onClose={() => { setShowEmailModal(false); setForm(emptyForm); setEditingAccount(null); }} editingAccount={editingAccount} form={form} setForm={setForm} onAdd={handleAddAccount} adding={adding} showToast={showToast} />

      <TestEmailModal isOpen={showTestModal} onClose={() => setShowTestModal(false)} accounts={accounts} />

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Settings</h1>
          <p className="text-text-secondary text-sm mt-1">Manage your account preferences and integrations</p>
        </div>
        <div className="flex items-center gap-3">
          {saveStatus === 'saving' && <span className="text-xs text-text-secondary flex items-center gap-1"><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>Saving...</span>}
          {saveStatus === 'saved' && <span className="text-xs text-green-400 flex items-center gap-1"><span className="material-symbols-outlined text-sm">check_circle</span>Saved</span>}
          <button onClick={() => setShowHelpPanel(true)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">help</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="space-y-6 flex-1 pb-20 sm:pb-0">
        {/* Subscription */}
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

        {/* Webhook URL */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">webhook</span>
            Webhook URL
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Use this URL to capture leads from any automation platform (Make.com, Zapier, custom integrations).
          </p>
          {webhookSecret ? (
            <div className="flex items-center gap-2">
              <code 
                className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-xs text-text-primary font-mono overflow-hidden text-ellipsis whitespace-nowrap max-w-full cursor-pointer"
                title={typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/${webhookSecret}` : ''}
                onClick={() => {
                  const url = typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/${webhookSecret}` : '';
                  navigator.clipboard.writeText(url);
                  setCopiedWebhook(true);
                  setTimeout(() => setCopiedWebhook(false), 2000);
                }}
              >
                {typeof window !== 'undefined' ? (() => {
                  const url = `${window.location.origin}/api/webhook/${webhookSecret}`;
                  // Truncate URL for mobile - show only first 25 chars + ... + last 3 chars
                  return url.length > 30 ? url.substring(0, 25) + '...' + url.substring(url.length - 3) : url;
                })() : ''}
              </code>
              <Button size="sm" onClick={copyWebhookUrl} className="flex-shrink-0">
                <span className="material-symbols-outlined text-sm">{copiedWebhook ? 'check' : 'content_copy'}</span>
                <span className="hidden sm:inline ml-1">{copiedWebhook ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
          ) : (
            <p className="text-xs text-text-secondary italic">Webhook URL will appear here after your account is set up.</p>
          )}

          {/* Webhook docs toggle */}
          {webhookSecret && (
            <div className="mt-4 pt-4 border-t border-border-subtle">
              <button
                onClick={() => setShowWebhookDocs(!showWebhookDocs)}
                className="flex items-center gap-1.5 text-xs text-primary hover:text-primary-light transition-colors"
              >
                <span className="material-symbols-outlined text-sm">{showWebhookDocs ? "expand_more" : "chevron_right"}</span>
                {showWebhookDocs ? "Hide" : "Show"} payload format & examples
              </button>

              {showWebhookDocs && (
                <div className="mt-3 space-y-4 text-xs text-text-secondary">
                  <p>Send a <code className="bg-bg-deep px-1.5 py-0.5 rounded text-primary-light font-mono">POST</code> request with <code className="bg-bg-deep px-1.5 py-0.5 rounded text-primary-light font-mono">Content-Type: application/json</code>. Only <code className="bg-bg-deep px-1.5 py-0.5 rounded text-primary-light font-mono">email</code> is required — all other fields are optional.</p>

                  {/* Field reference */}
                  <div>
                    <p className="font-semibold text-text-primary mb-2">Accepted Fields</p>
                    <div className="rounded-lg border border-border-subtle overflow-x-auto -mx-2 px-2">
                      <table className="w-full text-left min-w-max">
                        <thead>
                          <tr className="bg-bg-deep">
                            <th className="px-3 py-1.5 font-semibold text-text-primary">Field</th>
                            <th className="px-3 py-1.5 font-semibold text-text-primary">Required</th>
                            <th className="px-3 py-1.5 font-semibold text-text-primary">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {[
                            { field: "email", required: true, desc: "Lead email address (must be unique)" },
                            { field: "name", required: false, desc: "Full name" },
                            { field: "phone", required: false, desc: "Phone number" },
                            { field: "company", required: false, desc: "Company name" },
                            { field: "title", required: false, desc: "Job title" },
                            { field: "linkedin", required: false, desc: "LinkedIn profile URL" },
                            { field: "location", required: false, desc: "City, state, or country" },
                            { field: "companyWebsite", required: false, desc: "Company website URL" },
                            { field: "company_website", required: false, desc: "Alias for companyWebsite" },
                            { field: "bio", required: false, desc: "Short bio or description" },
                            { field: "notes", required: false, desc: "Free-form notes" },
                            { field: "industry", required: false, desc: "Industry sector" },
                            { field: "companySize", required: false, desc: "Company size (e.g. '50-200')" },
                            { field: "interests", required: false, desc: "Areas of interest" },
                            { field: "campaignId", required: false, desc: "Campaign ID to associate" },
                            { field: "source", required: false, desc: "Source label (see below)" },
                          ].map((row) => (
                            <tr key={row.field} className="bg-surface-container/30">
                              <td className="px-3 py-1.5 font-mono text-primary-light">{row.field}</td>
                              <td className="px-3 py-1.5">
                                {row.required ? (
                                  <span className="text-amber-400 font-semibold">required</span>
                                ) : (
                                  <span className="text-text-secondary">optional</span>
                                )}
                              </td>
                              <td className="px-3 py-1.5">{row.desc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Source values */}
                  <div>
                    <p className="font-semibold text-text-primary mb-1.5">Source Values</p>
                    <p className="mb-2">Set <code className="bg-bg-deep px-1.5 py-0.5 rounded text-primary-light font-mono">source</code> to categorize where the lead came from. Defaults to <code className="bg-bg-deep px-1.5 py-0.5 rounded text-primary-light font-mono">WEBHOOK</code> if omitted.</p>
                    <div className="flex flex-wrap gap-1.5">
                      {["WEB_FORM", "CAMPAIGN", "LINKEDIN", "REFERRAL", "CONFERENCE", "COLD_OUTREACH", "WEBHOOK", "MAKE_COM", "API", "FACEBOOK_ADS", "INSTAGRAM_ADS", "GOOGLE_ADS", "LINKEDIN_ADS", "CHAT_WIDGET", "EMAIL_INBOUND", "LINKEDIN_ORGANIC"].map((s) => (
                        <code key={s} className="px-1.5 py-0.5 rounded bg-bg-deep text-text-secondary font-mono text-[10px]">{s}</code>
                      ))}
                    </div>
                  </div>

                  {/* Example payload */}
                  <div>
                    <p className="font-semibold text-text-primary mb-1.5">Example Payload</p>
                    <pre className="bg-bg-deep border border-border-subtle rounded-lg p-3 overflow-x-auto text-[11px] leading-relaxed font-mono text-text-secondary">{`{
  "email": "jane@acme.com",
  "name": "Jane Doe",
  "company": "Acme Corp",
  "title": "VP of Marketing",
  "phone": "+1234567890",
  "linkedin": "https://linkedin.com/in/janedoe",
  "location": "San Francisco, CA",
  "companyWebsite": "https://acme.com",
  "industry": "SaaS",
  "source": "WEBHOOK"
}`}</pre>
                  </div>

                  {/* cURL example */}
                  <div>
                    <p className="font-semibold text-text-primary mb-1.5">cURL Example</p>
                    <pre className="bg-bg-deep border border-border-subtle rounded-lg p-3 overflow-x-auto text-[11px] leading-relaxed font-mono text-text-secondary">{`curl -X POST ${typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/${webhookSecret}` : "YOUR_WEBHOOK_URL"} \\
  -H "Content-Type: application/json" \\
  -d '{
    "email": "jane@acme.com",
    "name": "Jane Doe",
    "company": "Acme Corp",
    "source": "WEBHOOK"
  }'`}</pre>
                  </div>

                  {/* Response format */}
                  <div>
                    <p className="font-semibold text-text-primary mb-1.5">Response</p>
                    <pre className="bg-bg-deep border border-border-subtle rounded-lg p-3 overflow-x-auto text-[11px] leading-relaxed font-mono text-text-secondary">{`// New lead
{ "status": "created", "leadId": "clx...", "source": "WEBHOOK" }

// Duplicate (merged into existing lead)
{ "status": "merged", "leadId": "clx...", "updatedFields": ["title", "company"] }

// Duplicate rejected (existing lead in advanced stage)
{ "status": "duplicate_rejected", "matchedLeadId": "clx..." }`}</pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </GlassCard>

        {/* LinkedIn Connection */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
            LinkedIn Connection
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Connect your LinkedIn account to automatically enrich leads with professional data and track their activity.
          </p>

          {linkedinAccount ? (
            <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                </div>
                <div>
                  <p className="text-sm font-medium">Auto Sequence</p>
                  <p className="text-xs text-text-secondary">Start email sequences automatically</p>
                </div>
                <Toggle enabled={settings.autoSequence} onChange={(v) => update("autoSequence", v)} />
              </div>
            </div>
          </GlassCard>

          {/* Intent Thresholds */}
          <GlassCard>
            <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0077B5] text-lg">people</span>
              LinkedIn Connections
            </h2>
            <p className="text-xs text-text-secondary mb-4">
              Import your LinkedIn connections as leads in your pipeline.
            </p>

            {!showConnections ? (
              <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[#0077B5] text-lg">people</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">View & Import Connections</p>
                    <p className="text-xs text-text-secondary">
                      {linkedinConnections.length > 0 
                        ? `${linkedinConnections.length} connections available for import`
                        : 'No connections loaded yet'}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    fetchLinkedInConnections();
                    setShowConnections(true);
                  }}
                  disabled={loadingConnections}
                  className="bg-[#0077B5] hover:bg-[#00619b] text-white"
                >
                  {loadingConnections ? (
                    <>
                      <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                      <span className="hidden sm:inline ml-1">Loading...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm">visibility</span>
                      <span className="hidden sm:inline ml-1">View</span>
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-text-primary">
                    {linkedinConnections.length} connection{linkedinConnections.length !== 1 && 's'} found
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => setShowConnections(false)}
                      variant="secondary"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                      <span className="hidden sm:inline ml-1">Close</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleImportAllConnections}
                      disabled={loadingConnections || linkedinConnections.length === 0}
                      className="bg-[#0077B5] hover:bg-[#00619b] text-white"
                    >
                      {loadingConnections ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                          <span className="hidden sm:inline ml-1">Importing...</span>
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm">download</span>
                          <span className="hidden sm:inline ml-1">Import All</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {linkedinConnections.length === 0 ? (
                  <div className="p-4 text-center rounded-lg border border-border-subtle bg-surface-container/30">
                    <p className="text-xs text-text-secondary">No connections found</p>
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {linkedinConnections.map((conn: any) => (
                      <div key={conn.id} className="flex items-center gap-3 p-3 rounded-lg border border-border-subtle bg-surface-container/30">
                        <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-[#0077B5] text-sm">person</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text-primary truncate">
                            {conn.firstName} {conn.lastName}
                          </p>
                          <p className="text-xs text-text-secondary truncate">
                            {conn.headline || 'No headline available'}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleImportConnections([conn.id])}
                          disabled={loadingConnections}
                          className="bg-[#0077B5] hover:bg-[#00619b] text-white"
                        >
                          <span className="material-symbols-outlined text-sm">add</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </GlassCard>
        )}

        {/* Twitter/X Connection - Coming Soon */}
        <GlassCard className="opacity-75">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
              Twitter/X Connection
            </h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-tertiary/15 text-tertiary border border-tertiary/30">
              <span className="material-symbols-outlined text-xs">schedule</span>
              Coming Soon
            </span>
          </div>
          <p className="text-xs text-text-secondary mb-4">
            Connect your Twitter/X account to import followers and monitor hashtags for potential leads.
          </p>

          <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
              </div>
              <div>
                <p className="text-sm font-medium text-text-primary">Twitter/X Integration</p>
                <p className="text-xs text-text-secondary">Import followers and monitor hashtags</p>
              </div>
            </div>
            <Button
              size="sm"
              disabled
              className="bg-[#1DA1F2]/50 text-white cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-sm">schedule</span>
              <span className="hidden sm:inline ml-1">Coming Soon</span>
            </Button>
          </div>

          <div className="mt-4 p-3 rounded-lg bg-surface-container/40 border border-border-subtle">
            <p className="text-xs text-text-secondary">
              <span className="material-symbols-outlined text-xs text-info align-middle mr-1">info</span>
              Twitter/X API integration is currently in development. We're working on making this feature available soon. Stay tuned for updates!
            </p>
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">person</span>
            Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Name</label>
              <input
                type="text"
                value={settings.name}
                onChange={(e) => update("name", e.target.value)}
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Role</label>
              <input
                type="text"
                value={settings.role}
                onChange={(e) => update("role", e.target.value)}
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => update("email", e.target.value)}
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Company</label>
              <input
                type="text"
                value={settings.company}
                onChange={(e) => update("company", e.target.value)}
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>
          </div>
        </GlassCard>

        {/* AI Agent Settings */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary-light text-lg">psychology</span>
            AI Agent Configuration
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Auto-Enrichment</p>
                <p className="text-xs text-text-secondary">Automatically enrich new leads when they enter the pipeline</p>
              </div>
              <Toggle enabled={settings.autoEnrich} onChange={(v) => update("autoEnrich", v)} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Auto-Outreach Drafts</p>
                <p className="text-xs text-text-secondary">Generate outreach drafts for high-intent leads automatically</p>
              </div>
              <Toggle enabled={settings.autoOutreach} onChange={(v) => update("autoOutreach", v)} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-sm font-medium">Intent Score Threshold</p>
                  <p className="text-xs text-text-secondary">Minimum score to flag as high-intent</p>
                </div>
                <span className="text-sm font-bold text-secondary-light">{settings.intentThreshold}</span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                value={settings.intentThreshold}
                onChange={(e) => update("intentThreshold", Number(e.target.value))}
                className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-secondary"
              />
            </div>
          </div>
        </GlassCard>

        {/* KPI Targets */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-tertiary text-lg">flag</span>
            KPI Targets
          </h2>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-sm font-medium">High-Intent Leads Target</p>
                  <span className="text-sm font-bold text-tertiary">{settings.highIntentTarget}</span>
                </div>
                <input type="range" min={1} max={100} value={settings.highIntentTarget} onChange={(e) => update("highIntentTarget", Number(e.target.value))} className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-tertiary" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Enrichment Rate Target</p>
                  <span className="text-sm font-bold text-secondary-light">{settings.enrichmentRateTarget}%</span>
                </div>
                <input type="range" min={50} max={100} value={settings.enrichmentRateTarget} onChange={(e) => update("enrichmentRateTarget", Number(e.target.value))} className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-secondary" />
              </div>
            </div>
          </GlassCard>

          {/* Notifications */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-primary text-xl">notifications</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Notifications</h2>
                <p className="text-xs text-text-secondary">Configure how you receive alerts</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Push Notifications</p>
                  <p className="text-xs text-text-secondary">Receive alerts for high-intent leads</p>
                </div>
                <Toggle enabled={settings.pushNotifications} onChange={(v) => update("pushNotifications", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Email Reply Alerts</p>
                  <p className="text-xs text-text-secondary">Notify when leads reply to emails</p>
                </div>
                <Toggle enabled={settings.notifyEmailReply} onChange={(v) => update("notifyEmailReply", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Positive Reply Alerts</p>
                  <p className="text-xs text-text-secondary">Notify when leads show interest</p>
                </div>
                <Toggle enabled={settings.notifyPositiveReply} onChange={(v) => update("notifyPositiveReply", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Daily Digest</p>
                  <p className="text-xs text-text-secondary">Receive a daily summary of activity</p>
                </div>
                <Toggle enabled={settings.notifyDailyDigest} onChange={(v) => update("notifyDailyDigest", v)} />
              </div>
            </div>
          </GlassCard>

          {/* Telegram Integration */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-[#2AABEE]/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#2AABEE] text-xl">send</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Telegram Notifications</h2>
                <p className="text-xs text-text-secondary">Get real-time alerts in Telegram</p>
              </div>
            </div>
            <div className="space-y-4">
              {botHandle && (
                <a href={`https://t.me/${botHandle.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-[#2AABEE] text-white text-sm font-semibold hover:bg-[#229ED9] transition-colors">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/></svg>
                  Connect via Telegram
                </a>
              )}
              {telegramChatIds.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-text-secondary font-medium">Connected:</p>
                  {telegramChatIds.map((id) => (
                    <div key={id} className="flex items-center justify-between p-2 rounded-lg border border-border-subtle bg-surface-container/30">
                      <span className="text-sm font-mono">{id}</span>
                      <button onClick={() => handleRemoveChatId(id)} className="text-red-400 hover:text-red-300 p-1">
                        <span className="material-symbols-outlined text-sm">delete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => setShowManualSetup(!showManualSetup)} className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">{showManualSetup ? "expand_less" : "expand_more"}</span>
                {showManualSetup ? "Hide" : "Manual setup"}
              </button>
              {showManualSetup && (
                <div className="flex gap-2">
                  <input type="text" value={newChatId} onChange={(e) => setNewChatId(e.target.value)} placeholder="Enter Chat ID" className={inputClass} onKeyDown={(e) => e.key === "Enter" && handleAddChatId()} />
                  <Button size="sm" onClick={handleAddChatId} disabled={addingChatId || !newChatId.trim()}>{addingChatId ? "Adding..." : "Add"}</Button>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Appearance */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-secondary text-xl">palette</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Appearance</h2>
                <p className="text-xs text-text-secondary">Customize the interface</p>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-text-secondary">Use dark theme across the interface</p>
              </div>
              <Toggle enabled={settings.darkMode} onChange={(v) => update("darkMode", v)} />
            </div>
          </GlassCard>

          {/* Sign Out */}
          <div className="flex justify-center pt-4">
            <Button variant="secondary" onClick={handleLogout} className="text-red-400 hover:text-red-300 hover:border-red-400/40">
              <span className="material-symbols-outlined text-sm">logout</span>
              <span className="ml-1">Sign Out</span>
            </Button>
          </div>
        </div>
      )}

      {/* Email Tab */}
      {activeTab === 'email' && (
        <div className="space-y-6">
          {/* Email Accounts */}
          <GlassCard>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-xl">mail</span>
                </div>
                <div>
                  <h2 className="text-base font-semibold">Email Accounts</h2>
                  <p className="text-xs text-text-secondary">Manage your sending accounts</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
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
                <Button size="sm" onClick={() => setShowEmailModal(true)}>
                  <span className="material-symbols-outlined text-sm">add</span>
                  Add
                </Button>
                <Button variant="secondary" size="sm" onClick={handleConnectGmail} disabled={connectingGmail}>
                  <span className="material-symbols-outlined text-sm">mail</span>
                  {connectingGmail ? "Connecting..." : "Gmail"}
                </Button>
              </div>
            </div>

            {loadingAccounts ? (
              <div className="flex items-center justify-center py-8">
                <span className="material-symbols-outlined animate-spin text-text-secondary">progress_activity</span>
              </div>
            ) : accounts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-surface-container/50 flex items-center justify-center mb-4">
                  <span className="material-symbols-outlined text-3xl text-text-secondary/40">mail_off</span>
                </div>
                <p className="text-sm font-medium text-text-primary">No email accounts connected</p>
                <p className="text-xs text-text-secondary mt-1">Add an account to start sending outreach emails</p>
              </div>
            ) : (
              <div className="space-y-2">
                {accounts.map((acct) => (
                  <div key={acct.id} className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary text-lg">mail</span>
                      </div>
                      <div>
                        <p className="text-sm font-medium">{acct.email}</p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs text-text-secondary capitalize">{acct.provider}</p>
                          {acct.oauthRefreshToken && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30">OAuth</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleEditAccount(acct)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-primary transition-colors">
                        <span className="material-symbols-outlined text-lg">edit</span>
                      </button>
                      <button onClick={() => setDeleteTarget(acct)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors">
                        <span className="material-symbols-outlined text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Reply Check Result */}
          {replyCheckResult && (
            <GlassCard>
              <div className={`flex items-start gap-3 p-4 rounded-lg ${replyCheckResult.replies > 0 ? "bg-tertiary/5 border border-tertiary/20" : replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network") ? "bg-red-500/5 border border-red-500/20" : "bg-surface-container/50 border border-border-subtle"}`}>
                <span className={`material-symbols-outlined text-lg mt-0.5 ${replyCheckResult.replies > 0 ? "text-tertiary" : replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network") ? "text-red-400" : "text-text-secondary"}`}>{replyCheckResult.replies > 0 ? "mark_email_read" : replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network") ? "error" : "inbox"}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary">{replyCheckResult.message}</p>
                  <p className="text-xs text-text-secondary mt-0.5">{replyCheckResult.checked} email(s) scanned {replyCheckResult.replies > 0 ? `• ${replyCheckResult.replies} reply(ies) found` : "• no new replies"}</p>
                </div>
                <button onClick={() => setReplyCheckResult(null)} className="text-text-secondary hover:text-text-primary shrink-0">
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
            </GlassCard>
          )}

          {/* Template Style */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-secondary text-xl">palette</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Email Template Style</h2>
                <p className="text-xs text-text-secondary">Choose a visual style for your outreach emails</p>
              </div>
            )}
          </div>
        </GlassCard>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4">
          <Button variant="secondary" onClick={handleLogout} className="text-red-400 hover:text-red-300 hover:border-red-400/40 w-full sm:w-auto">
            <span className="material-symbols-outlined text-sm">logout</span>
            <span className="ml-1">Sign Out</span>
          </Button>
          <div className="flex gap-3 w-full sm:w-auto">
            <Button variant="secondary" onClick={() => router.back()} className="flex-1 sm:flex-none">Cancel</Button>
            <Button variant="primary" onClick={handleSave} className="flex-1 sm:flex-none">
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </div>
      <HelpPanel isOpen={showHelpPanel} onClose={() => setShowHelpPanel(false)} />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span></div>}>
      <SettingsContent />
    </Suspense>
  );
}
