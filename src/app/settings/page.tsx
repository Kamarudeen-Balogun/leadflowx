"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { TEMPLATE_STYLES } from "@/lib/email-styles";

// ── Types ────────────────────────────────────────────────────────────────────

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

// ── Tab Switcher Component ────────────────────────────────────────────────────

function TabSwitcher({ activeTab, onTabChange }: { activeTab: 'general' | 'email'; onTabChange: (tab: 'general' | 'email') => void }) {
  return (
    <div className="flex items-center justify-center mb-8">
      <div className="inline-flex items-center bg-surface-container/60 rounded-full p-1.5 border border-border-subtle shadow-sm">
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
        // Reset to neutral after showing "Saved" for 2 seconds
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

  // Debounced auto-save - only trigger when there are unsaved changes
  useEffect(() => {
    // Don't auto-save if we're already saving or just saved
    if (saveStatus === 'saving' || saveStatus === 'saved') return;
    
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
          <div className="min-w-[80px] flex justify-end">
            {saveStatus === 'saving' && <span className="text-xs text-text-secondary flex items-center gap-1"><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>Saving...</span>}
            {saveStatus === 'saved' && <span className="text-xs text-green-400 flex items-center gap-1"><span className="material-symbols-outlined text-sm">check_circle</span>Saved</span>}
          </div>
          <button onClick={() => setShowHelpPanel(true)} className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined text-xl">help</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} />

      {/* General Tab */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          {/* Agent Automation */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-primary text-xl">smart_toy</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Agent Automation</h2>
                <p className="text-xs text-text-secondary">Configure AI agents to automatically process leads</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Auto Enrich</p>
                  <p className="text-xs text-text-secondary">Automatically enrich new leads with company data</p>
                </div>
                <Toggle enabled={settings.autoEnrich} onChange={(v) => update("autoEnrich", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Auto Score</p>
                  <p className="text-xs text-text-secondary">Calculate intent scores for new leads</p>
                </div>
                <Toggle enabled={settings.autoScore} onChange={(v) => update("autoScore", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                <div>
                  <p className="text-sm font-medium">Auto Draft</p>
                  <p className="text-xs text-text-secondary">Generate email drafts for high-intent leads</p>
                </div>
                <Toggle enabled={settings.autoDraft} onChange={(v) => update("autoDraft", v)} />
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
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
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-secondary text-xl">tune</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">Intent Thresholds</h2>
                <p className="text-xs text-text-secondary">Set score boundaries for lead classification</p>
              </div>
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">High Intent</p>
                  <span className="text-sm font-bold text-tertiary">{settings.highIntentThreshold}%</span>
                </div>
                <input type="range" min={50} max={100} value={settings.highIntentThreshold} onChange={(e) => update("highIntentThreshold", Number(e.target.value))} className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-tertiary" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Medium Intent</p>
                  <span className="text-sm font-bold text-secondary">{settings.mediumIntentThreshold}%</span>
                </div>
                <input type="range" min={20} max={70} value={settings.mediumIntentThreshold} onChange={(e) => update("mediumIntentThreshold", Number(e.target.value))} className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-secondary" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium">Low Intent</p>
                  <span className="text-sm font-bold text-primary">{settings.lowIntentThreshold}%</span>
                </div>
                <input type="range" min={5} max={40} value={settings.lowIntentThreshold} onChange={(e) => update("lowIntentThreshold", Number(e.target.value))} className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-primary" />
              </div>
            </div>
          </GlassCard>

          {/* KPI Targets */}
          <GlassCard>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-tertiary/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-tertiary text-xl">flag</span>
              </div>
              <div>
                <h2 className="text-base font-semibold">KPI Targets</h2>
                <p className="text-xs text-text-secondary">Set goals for your lead pipeline</p>
              </div>
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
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
            <div className="flex flex-col gap-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-primary text-lg sm:text-xl">mail</span>
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-semibold">Email Accounts</h2>
                  <p className="text-[10px] sm:text-xs text-text-secondary">Manage your sending accounts</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {accounts.length > 0 && (
                  <>
                    <Button variant="secondary" size="sm" onClick={handleCheckReplies} disabled={checkingReplies}>
                      <span className={`material-symbols-outlined text-sm ${checkingReplies ? "animate-spin" : ""}`}>{checkingReplies ? "progress_activity" : "inbox"}</span>
                      <span className="hidden sm:inline">{checkingReplies ? "Checking..." : "Check Replies"}</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setShowTestModal(true)}>
                      <span className="material-symbols-outlined text-sm">science</span>
                      <span className="hidden sm:inline">Test</span>
                    </Button>
                  </>
                )}
                <Button size="sm" onClick={() => setShowEmailModal(true)}>
                  <span className="material-symbols-outlined text-sm">add</span>
                  <span className="hidden sm:inline">Add</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={handleConnectGmail} disabled={connectingGmail}>
                  <span className="material-symbols-outlined text-sm">mail</span>
                  <span className="hidden sm:inline">{connectingGmail ? "Connecting..." : "Gmail"}</span>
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
                  <div key={acct.id} className="flex items-center justify-between p-2 sm:p-3 rounded-lg border border-border-subtle bg-surface-container/30 hover:bg-surface-container/50 transition-colors">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-primary text-base sm:text-lg">mail</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium truncate">{acct.email}</p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-[10px] sm:text-xs text-text-secondary capitalize">{acct.provider}</p>
                          {acct.oauthRefreshToken && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-medium px-1 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30">OAuth</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                      <button onClick={() => handleEditAccount(acct)} className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-primary transition-colors">
                        <span className="material-symbols-outlined text-base sm:text-lg">edit</span>
                      </button>
                      <button onClick={() => setDeleteTarget(acct)} className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors">
                        <span className="material-symbols-outlined text-base sm:text-lg">delete</span>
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
            </div>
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
                          <div className="mt-2 inline-block px-2 py-0.5 rounded text-[8px] font-semibold text-white" style={{ background: style.colors.accent }}>CTA</div>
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
        </div>
      )}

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
