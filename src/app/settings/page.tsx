
"use client";

import Link from 'next/link';
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback, Suspense } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Toast } from "@/components/ui/Toast";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { createClient } from "@/lib/supabase/client";
import { TEMPLATE_STYLES } from "@/lib/email-styles";

// ── Types ────────────────────────────────────────────────────────────────────

interface Settings {
  name: string;
  role: string;
  email: string;
  company: string;
  autoEnrich: boolean;
  autoOutreach: boolean;
  intentThreshold: number;
  pushNotifications: boolean;
  darkMode: boolean;
  webhookUrl: string;
  highIntentTarget: number;
  enrichmentRateTarget: number;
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

const defaultSettings: Settings = {
  name: "",
  role: "",
  email: "",
  company: "",
  autoEnrich: true,
  autoOutreach: false,
  intentThreshold: 80,
  pushNotifications: true,
  darkMode: true,
  webhookUrl: "",
  highIntentTarget: 10,
  enrichmentRateTarget: 80,
  notifyEmailReply: true,
  notifyPositiveReply: true,
  notifyNegativeReply: true,
  notifySequenceComplete: false,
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
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span></div>}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'general' | 'email'>('general');
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Settings saved successfully");
  const [toastVariant, setToastVariant] = useState<"success" | "info">("success");
  const [toastIcon, setToastIcon] = useState("check_circle");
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
  const [showConnections, setShowConnections] = useState(false);

  // Twitter state
  const [twitterAccount, setTwitterAccount] = useState<{ id: string; username: string } | null>(null);
  const [connectingTwitter, setConnectingTwitter] = useState(false);
  const [twitterFollowers, setTwitterFollowers] = useState<any[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [showTwitterFollowers, setShowTwitterFollowers] = useState(false);

  // Email tab state
  const [emailAccounts, setEmailAccounts] = useState<EmailAccount[]>([]);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState("professional");
  const [form, setForm] = useState<NewAccountForm>(emptyForm);
  const [editingAccount, setEditingAccount] = useState<EmailAccount | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        setWebhookSecret(data.webhookSecret || '');
        setSettings((prev) => {
          const merged = { ...prev };
          const boolKeys: (keyof Settings)[] = ["autoEnrich", "autoOutreach", "pushNotifications", "darkMode", "notifyEmailReply", "notifyPositiveReply", "notifyNegativeReply", "notifySequenceComplete", "notifyDailyDigest"];
          const numKeys: (keyof Settings)[] = ["intentThreshold", "highIntentTarget", "enrichmentRateTarget"];
          for (const key of Object.keys(merged) as (keyof Settings)[]) {
            if (key in data) {
              const val = data[key as string];
              if (boolKeys.includes(key)) {
                (merged as any)[key] = val === "true";
              } else if (numKeys.includes(key)) {
                (merged as any)[key] = Number(val) || prev[key];
              } else {
                (merged as any)[key] = val;
              }
            }
          }
          return merged;
        });
      }
    } catch (err) {
      console.error("Failed to fetch settings:", err);
    }
  }, []);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const copyWebhookUrl = () => {
    if (!webhookSecret) return;
    const url = `${window.location.origin}/api/webhook/${webhookSecret}`;
    navigator.clipboard.writeText(url);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Clear session cookie
    document.cookie = 'lfx_session=; path=/; max-age=0';
    router.push('/');
    router.refresh();
  };

  const fetchLinkedinAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/email-accounts");
      if (res.ok) {
        const data = await res.json();
        const linkedinAcct = Array.isArray(data) 
          ? data.find((a: any) => a.provider === 'linkedin_oauth' && a.isActive)
          : (data.accounts ?? []).find((a: any) => a.provider === 'linkedin_oauth' && a.isActive);
        setLinkedinAccount(linkedinAcct ? { id: linkedinAcct.id, email: linkedinAcct.email } : null);
      }
    } catch {
      setLinkedinAccount(null);
    }
  }, []);

  useEffect(() => { fetchLinkedinAccount(); }, [fetchLinkedinAccount]);

  const handleConnectLinkedin = async () => {
    setConnectingLinkedin(true);
    try {
      const res = await fetch('/api/auth/linkedin/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      // Redirect to LinkedIn OAuth
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToastMessage(err.message || 'Failed to connect LinkedIn');
      setShowToast(true);
      setConnectingLinkedin(false);
    }
  };

  const handleDisconnectLinkedin = async () => {
    if (!linkedinAccount) return;
    try {
      const res = await fetch(`/api/email-accounts?id=${encodeURIComponent(linkedinAccount.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToastMessage("LinkedIn disconnected");
        setShowToast(true);
        setLinkedinAccount(null);
      } else {
        setToastMessage("Failed to disconnect LinkedIn");
        setShowToast(true);
      }
    } catch {
      setToastMessage("Failed to disconnect LinkedIn");
      setShowToast(true);
    }
  };

  // Handle LinkedIn OAuth callback results
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkedinConnected = params.get('linkedin_connected');
    const linkedinError = params.get('linkedin_error');

    if (linkedinConnected === 'true') {
      setShowToast(true);
      setToastMessage("LinkedIn connected successfully!");
      // Refresh LinkedIn account info
      fetchLinkedinAccount();
      // Clean up URL
      router.replace('/settings');
    } else if (linkedinError) {
      setShowToast(true);
      setToastMessage(`LinkedIn connection failed: ${linkedinError}`);
      router.replace('/settings');
    }
  }, [router, fetchLinkedinAccount]);

  const fetchTwitterAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/email-accounts");
      if (res.ok) {
        const data = await res.json();
        const twitterAcct = Array.isArray(data) 
          ? data.find((a: any) => a.provider === 'twitter_oauth' && a.isActive)
          : (data.accounts ?? []).find((a: any) => a.provider === 'twitter_oauth' && a.isActive);
        setTwitterAccount(twitterAcct ? { id: twitterAcct.id, username: twitterAcct.email } : null);
      }
    } catch {
      setTwitterAccount(null);
    }
  }, []);

  useEffect(() => { fetchTwitterAccount(); }, [fetchTwitterAccount]);

  const handleConnectTwitter = async () => {
    setConnectingTwitter(true);
    try {
      const res = await fetch('/api/auth/twitter/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      // Redirect to Twitter OAuth
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToastMessage(err.message || 'Failed to connect Twitter');
      setShowToast(true);
      setConnectingTwitter(false);
    }
  };

  const handleDisconnectTwitter = async () => {
    if (!twitterAccount) return;
    try {
      const res = await fetch(`/api/email-accounts?id=${encodeURIComponent(twitterAccount.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToastMessage("Twitter disconnected");
        setShowToast(true);
        setTwitterAccount(null);
      } else {
        setToastMessage("Failed to disconnect Twitter");
        setShowToast(true);
      }
    } catch {
      setToastMessage("Failed to disconnect Twitter");
      setShowToast(true);
    }
  };

  // Fetch Twitter followers
  const fetchTwitterFollowers = useCallback(async () => {
    if (!twitterAccount) return;
    setLoadingFollowers(true);
    try {
      const res = await fetch('/api/twitter/connections');
      if (res.ok) {
        const data = await res.json();
        setTwitterFollowers(data.followers || []);
      }
    } catch (err) {
      console.error('Failed to fetch Twitter followers:', err);
      setToastMessage('Failed to fetch Twitter followers');
      setShowToast(true);
    } finally {
      setLoadingFollowers(false);
    }
  }, [twitterAccount]);

  // Import all Twitter followers as leads
  const handleImportAllFollowers = async () => {
    if (!twitterAccount) return;
    try {
      const res = await fetch('/api/twitter/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ importFollowers: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setToastMessage(`Successfully imported ${data.imported} of ${data.total} followers`);
        setShowToast(true);
        setTwitterFollowers([]);
        setShowTwitterFollowers(false);
      } else {
        const errorData = await res.json();
        setToastMessage(errorData.error || 'Failed to import followers');
        setShowToast(true);
      }
    } catch (err) {
      console.error('Failed to import followers:', err);
      setToastMessage('Failed to import Twitter followers');
      setShowToast(true);
    }
  };

  // Fetch LinkedIn connections
  const fetchLinkedInConnections = useCallback(async () => {
    if (!linkedinAccount) return;
    setLoadingConnections(true);
    try {
      const res = await fetch('/api/linkedin/connections');
      if (res.ok) {
        const data = await res.json();
        setLinkedinConnections(data.connections || []);
      }
    } catch (err) {
      console.error('Failed to fetch LinkedIn connections:', err);
      setToastMessage('Failed to fetch LinkedIn connections');
      setShowToast(true);
    } finally {
      setLoadingConnections(false);
    }
  }, [linkedinAccount]);

  // Import selected LinkedIn connections as leads
  const handleImportConnections = async (connectionIds: string[]) => {
    if (!linkedinAccount) return;
    try {
      const res = await fetch('/api/linkedin/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionIds }),
      });
      if (res.ok) {
        const data = await res.json();
        setToastMessage(`Successfully imported ${data.imported} of ${data.total} connections`);
        setShowToast(true);
        setLinkedinConnections([]);
        setShowConnections(false);
      } else {
        const errorData = await res.json();
        setToastMessage(errorData.error || 'Failed to import connections');
        setShowToast(true);
      }
    } catch (err) {
      console.error('Failed to import connections:', err);
      setToastMessage('Failed to import LinkedIn connections');
      setShowToast(true);
    }
  };

  // Import all connections
  const handleImportAllConnections = async () => {
    if (!linkedinAccount) return;
    try {
      const res = await fetch('/api/linkedin/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionIds: 'all' }),
      });
      if (res.ok) {
        const data = await res.json();
        setToastMessage(`Successfully imported ${data.imported} of ${data.total} connections`);
        setShowToast(true);
        setLinkedinConnections([]);
        setShowConnections(false);
      } else {
        const errorData = await res.json();
        setToastMessage(errorData.error || 'Failed to import connections');
        setShowToast(true);
      }
    } catch (err) {
      console.error('Failed to import connections:', err);
      setToastMessage('Failed to import LinkedIn connections');
      setShowToast(true);
    }
  };

  const fetchTelegramChatIds = useCallback(async () => {
    try {
      const [idsRes, configRes] = await Promise.all([
        fetch("/api/telegram"),
        fetch("/api/telegram/config"),
      ]);
      if (idsRes.ok) {
        const data = await idsRes.json();
        setTelegramChatIds(data.chatIds || []);
      }
      if (configRes.ok) {
        const data = await configRes.json();
        setBotHandle(data.botHandle || "");
      }
    } catch {
      // silently fail
    } finally {
      setLoadingTelegram(false);
    }
  }, []);

  useEffect(() => { fetchTelegramChatIds(); }, [fetchTelegramChatIds]);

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
        const data = await res.json();
        if (data.testSent) {
          setToastMessage("Chat ID added and test notification sent!");
        } else {
          setToastMessage("Chat ID added (test notification could not be sent — check bot token)");
        }
        setShowToast(true);
        setNewChatId("");
        fetchTelegramChatIds();
      }
    } catch {
      setToastMessage("Failed to add chat ID");
      setShowToast(true);
    } finally {
      setAddingChatId(false);
    }
  };

  const handleRemoveChatId = async (chatId: string) => {
    try {
      await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId, action: "remove" }),
      });
      fetchTelegramChatIds();
      setToastMessage("Chat ID removed");
      setShowToast(true);
    } catch {
      setToastMessage("Failed to remove chat ID");
      setShowToast(true);
    }
  };

  const update = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        throw new Error(`Save failed: ${res.status}`);
      }
      setToastMessage("Settings saved successfully");
      setShowToast(true);
      // Re-fetch to confirm save
      await fetchSettings();
      // Trigger theme update
      localStorage.setItem("leadflowx_settings_changed", Date.now().toString());
      window.dispatchEvent(new StorageEvent("storage", { key: "leadflowx_settings_changed" }));
    } catch (err) {
      console.error("Failed to save settings:", err);
      setToastMessage("Failed to save settings");
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  const [showHelpPanel, setShowHelpPanel] = useState(false);

  return (
    <div className="max-w-4xl mx-auto animate-fade-in overflow-x-hidden flex flex-col min-h-screen pb-24 sm:pb-0">
      {showToast && (
        <Toast
          message={toastMessage}
          icon={toastMessage.includes("Failed") ? "error" : "check_circle"}
          variant={toastMessage.includes("Failed") ? "info" : "success"}
          onClose={() => setShowToast(false)}
        />
      )}

      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-headline-xl font-bold tracking-tight">Settings</h1>
            <p className="text-text-secondary text-sm mt-1">Configure your LeadFlowX workspace</p>
          </div>
          <button
            onClick={() => setShowHelpPanel(true)}
            className="sm:hidden p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-container-high transition-colors"
            title="Help"
          >
            <span className="material-symbols-outlined text-xl">help</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <TabSwitcher activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="space-y-6 flex-1 pb-20 sm:pb-0">
        {/* Email Tab Content */}
        {activeTab === 'email' && (
          <>
            <GlassCard>
              <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">mail</span>
                Email Accounts
              </h2>
              <p className="text-xs text-text-secondary mb-4">
                Connect email accounts for sending outreach and detecting replies.
              </p>
              
              <div className="space-y-3">
                {/* Add Email Account Button */}
                <button
                  onClick={() => setShowEmailModal(true)}
                  className="w-full flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-border-subtle hover:border-primary/50 hover:bg-primary/5 transition-all text-sm text-text-secondary hover:text-primary"
                >
                  <span className="material-symbols-outlined">add</span>
                  Add Email Account
                </button>
              </div>
            </GlassCard>

            <GlassCard>
              <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-lg">style</span>
                Email Template Style
              </h2>
              <p className="text-xs text-text-secondary mb-4">
                Choose the default style for your outreach emails.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Object.entries(TEMPLATE_STYLES).map(([key, style]) => (
                  <button
                    key={key}
                    onClick={() => setSelectedStyle(key)}
                    className={`p-4 rounded-lg border text-left transition-all ${
                      selectedStyle === key
                        ? 'border-primary bg-primary/10'
                        : 'border-border-subtle hover:border-primary/50 bg-surface-container/30'
                    }`}
                  >
                    <p className="text-sm font-medium text-text-primary">{style.name}</p>
                    <p className="text-xs text-text-secondary mt-1">{style.description}</p>
                  </button>
                ))}
              </div>
            </GlassCard>

            <GlassCard>
              <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-tertiary text-lg">science</span>
                Test Email Connection
              </h2>
              <p className="text-xs text-text-secondary mb-4">
                Send a test email to verify your SMTP configuration is working correctly.
              </p>
              
              <Button
                variant="secondary"
                onClick={() => setShowTestModal(true)}
                disabled={emailAccounts.length === 0}
              >
                <span className="material-symbols-outlined text-sm">send</span>
                <span className="ml-1">Send Test Email</span>
              </Button>
            </GlassCard>
          </>
        )}

        {/* General Tab Content */}
        {activeTab === 'general' && (
          <>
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
                  <p className="text-sm font-medium">{linkedinAccount.email}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#0077B5]/15 text-[#0077B5] border border-[#0077B5]/30">
                      <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                      LinkedIn
                    </span>
                    <span className="text-xs text-text-secondary">
                      Connected
                    </span>
                  </div>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDisconnectLinkedin}
                className="text-red-400 hover:text-red-300 hover:border-red-400/40"
              >
                <span className="material-symbols-outlined text-sm">disconnect</span>
                <span className="hidden sm:inline ml-1">Disconnect</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0077B5]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#0077B5] text-lg">business_center</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Connect LinkedIn</p>
                  <p className="text-xs text-text-secondary">Enable LinkedIn data enrichment</p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handleConnectLinkedin}
                disabled={connectingLinkedin}
                className="bg-[#0077B5] hover:bg-[#00619b] text-white"
              >
                {connectingLinkedin ? (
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

        {/* LinkedIn Connections */}
        {linkedinAccount && (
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

        {/* Twitter/X Connection */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
            Twitter/X Connection
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Connect your Twitter/X account to import followers and monitor hashtags for potential leads.
          </p>

          {twitterAccount ? (
            <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                </div>
                <div>
                  <p className="text-sm font-medium">@{twitterAccount.username}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#1DA1F2]/15 text-[#1DA1F2] border border-[#1DA1F2]/30">
                      <span className="material-symbols-outlined text-xs">check_circle</span>
                      Connected
                    </span>
                  </div>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDisconnectTwitter}
                className="text-red-400 hover:text-red-300 hover:border-red-400/40"
              >
                <span className="material-symbols-outlined text-sm">disconnect</span>
                <span className="hidden sm:inline ml-1">Disconnect</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[#1DA1F2] text-lg">public</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Connect Twitter/X</p>
                  <p className="text-xs text-text-secondary">Enable Twitter data enrichment</p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handleConnectTwitter}
                disabled={connectingTwitter}
                className="bg-[#1DA1F2] hover:bg-[#1a8cd8] text-white"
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

        {/* Twitter Followers */}
        {twitterAccount && (
          <GlassCard>
            <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#1DA1F2] text-lg">group</span>
              Twitter Followers
            </h2>
            <p className="text-xs text-text-secondary mb-4">
              Import your Twitter followers as leads in your pipeline.
            </p>

            {!showTwitterFollowers ? (
              <div className="flex items-center justify-between p-4 rounded-lg border border-border-subtle bg-surface-container/30">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-[#1DA1F2] text-lg">group</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">View & Import Followers</p>
                    <p className="text-xs text-text-secondary">
                      {twitterFollowers.length > 0 
                        ? `${twitterFollowers.length} followers available for import`
                        : 'No followers loaded yet'}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    fetchTwitterFollowers();
                    setShowTwitterFollowers(true);
                  }}
                  disabled={loadingFollowers}
                  className="bg-[#1DA1F2] hover:bg-[#1a8cd8] text-white"
                >
                  {loadingFollowers ? (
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
                    {twitterFollowers.length} follower{twitterFollowers.length !== 1 && 's'} found
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => setShowTwitterFollowers(false)}
                      variant="secondary"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                      <span className="hidden sm:inline ml-1">Close</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleImportAllFollowers}
                      disabled={loadingFollowers || twitterFollowers.length === 0}
                      className="bg-[#1DA1F2] hover:bg-[#1a8cd8] text-white"
                    >
                      {loadingFollowers ? (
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

                {twitterFollowers.length === 0 ? (
                  <div className="p-4 text-center rounded-lg border border-border-subtle bg-surface-container/30">
                    <p className="text-xs text-text-secondary">No followers found</p>
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {twitterFollowers.map((follower: any) => (
                      <div key={follower.id} className="flex items-center gap-3 p-3 rounded-lg border border-border-subtle bg-surface-container/30">
                        <div className="w-10 h-10 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-[#1DA1F2] text-sm">person</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text-primary truncate">
                            @{follower.username}
                          </p>
                          <p className="text-xs text-text-secondary truncate">
                            {follower.name || 'No name available'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </GlassCard>
        )}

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
                  <p className="text-xs text-text-secondary">Goal for high-intent prospects in your pipeline</p>
                </div>
                <span className="text-sm font-bold text-tertiary">{settings.highIntentTarget}</span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={settings.highIntentTarget}
                onChange={(e) => update("highIntentTarget", Number(e.target.value))}
                className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-tertiary"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-sm font-medium">Enrichment Rate Target</p>
                  <p className="text-xs text-text-secondary">Goal percentage for AI-enriched leads</p>
                </div>
                <span className="text-sm font-bold text-secondary-light">{settings.enrichmentRateTarget}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                value={settings.enrichmentRateTarget}
                onChange={(e) => update("enrichmentRateTarget", Number(e.target.value))}
                className="w-full h-1.5 bg-surface-container-highest rounded-full appearance-none cursor-pointer accent-secondary"
              />
            </div>
          </div>
        </GlassCard>

        {/* Notifications */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">notifications</span>
            Notifications
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Push Notifications</p>
                <p className="text-xs text-text-secondary">Receive alerts for high-intent leads and agent actions</p>
              </div>
              <Toggle enabled={settings.pushNotifications} onChange={(v) => update("pushNotifications", v)} />
            </div>
          </div>
        </GlassCard>

        {/* Email Reply Notifications */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary-light text-lg">mail</span>
            Email Reply Notifications
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">All Email Replies</p>
                <p className="text-xs text-text-secondary">Notify when leads reply to any email</p>
              </div>
              <Toggle enabled={settings.notifyEmailReply} onChange={(v) => update("notifyEmailReply", v)} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Positive Replies</p>
                <p className="text-xs text-text-secondary">Notify when leads show interest or want to move forward</p>
              </div>
              <Toggle enabled={settings.notifyPositiveReply} onChange={(v) => update("notifyPositiveReply", v)} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Negative Replies</p>
                <p className="text-xs text-text-secondary">Notify when leads are not interested or respond negatively</p>
              </div>
              <Toggle enabled={settings.notifyNegativeReply} onChange={(v) => update("notifyNegativeReply", v)} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Sequence Complete</p>
                <p className="text-xs text-text-secondary">Notify when an email sequence finishes</p>
              </div>
              <Toggle enabled={settings.notifySequenceComplete} onChange={(v) => update("notifySequenceComplete", v)} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Daily Digest</p>
                <p className="text-xs text-text-secondary">Receive a daily summary of all lead activity</p>
              </div>
              <Toggle enabled={settings.notifyDailyDigest} onChange={(v) => update("notifyDailyDigest", v)} />
            </div>
          </div>
        </GlassCard>

        {/* Appearance */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">palette</span>
            Appearance
          </h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Dark Mode</p>
              <p className="text-xs text-text-secondary">Use dark theme across the interface</p>
            </div>
            <Toggle enabled={settings.darkMode} onChange={(v) => update("darkMode", v)} />
          </div>
        </GlassCard>

        {/* Telegram Notifications */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">send</span>
            Telegram Notifications
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Get real-time notifications about leads and replies in Telegram.
          </p>

          {botHandle ? (
            <>
              <a
                href={`https://t.me/${botHandle.replace(/^@/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-[#2AABEE] text-white text-sm font-semibold hover:bg-[#229ED9] transition-colors mb-4"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
                </svg>
                Connect via Telegram
              </a>
              <p className="text-xs text-text-secondary text-center mb-4">
                Bot: <code className="bg-bg-deep px-1 rounded">{botHandle}</code> — click the button above, then tap <strong>Start</strong> in Telegram
              </p>
            </>
          ) : (
            <div className="mb-4 p-3 rounded-lg bg-surface-container/40 border border-border-subtle">
              <p className="text-xs text-text-secondary">
                Set <code className="bg-bg-deep px-1 rounded">TELEGRAM_BOT_HANDLE</code> in your environment to enable the connect button.
              </p>
            </div>
          )}

          {/* Connected users */}
          {loadingTelegram ? (
            <div className="flex items-center py-3">
              <span className="material-symbols-outlined animate-spin text-text-secondary">progress_activity</span>
            </div>
          ) : telegramChatIds.length > 0 && (
            <div className="mb-4">
              <p className="text-xs text-text-secondary font-semibold mb-2">Connected users:</p>
              <div className="space-y-2">
                {telegramChatIds.map((id) => (
                  <div key={id} className="flex items-center justify-between p-2 rounded-lg border border-border-subtle bg-surface-container/30">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-sm">person</span>
                      <span className="text-sm font-mono">{id}</span>
                    </div>
                    <button
                      onClick={() => handleRemoveChatId(id)}
                      className="text-red-400 hover:text-red-300 p-1"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manual setup fallback */}
          <div>
            <button
              onClick={() => setShowManualSetup(!showManualSetup)}
              className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">{showManualSetup ? "expand_less" : "expand_more"}</span>
              {showManualSetup ? "Hide" : "Manual setup"}
            </button>
            {showManualSetup && (
              <div className="mt-2 space-y-2">
                {botHandle && (
                  <p className="text-xs text-text-secondary">
                    1. Open Telegram and start <code className="bg-bg-deep px-1 rounded">{botHandle}</code>, then tap <strong>Start</strong>
                  </p>
                )}
                <p className="text-xs text-text-secondary">
                  {botHandle ? "2." : "1."} Or enter your Chat ID below (use <code className="bg-bg-deep px-1 rounded">/id</code> in the bot to find it):
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newChatId}
                    onChange={(e) => setNewChatId(e.target.value)}
                    placeholder="Enter Chat ID (e.g. 123456789)"
                    className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                    onKeyDown={(e) => e.key === "Enter" && handleAddChatId()}
                  />
                  <Button size="sm" onClick={handleAddChatId} disabled={addingChatId || !newChatId.trim()}>
                    {addingChatId ? "Adding..." : "Add & Test"}
                  </Button>
                </div>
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
          </>
        )}
      </div>

      {/* Modals */}
      <EmailAccountModal
        isOpen={showEmailModal}
        onClose={() => {
          setShowEmailModal(false);
          setEditingAccount(null);
          setForm(emptyForm);
        }}
        editingAccount={editingAccount}
        form={form}
        setForm={setForm}
        onAdd={async () => {
          if (!form.email) return;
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
              setToastMessage(editingAccount ? "Email account updated" : "Email account added");
              setShowToast(true);
              setForm(emptyForm);
              setShowEmailModal(false);
              setEditingAccount(null);
              // Refresh accounts
              const accountsRes = await fetch("/api/email-accounts");
              if (accountsRes.ok) {
                const data = await accountsRes.json();
                setEmailAccounts(Array.isArray(data) ? data : data.accounts ?? []);
              }
            }
          } catch {
            setToastMessage("Failed to save email account");
            setShowToast(true);
          } finally {
            setAdding(false);
          }
        }}
        adding={adding}
        showToast={(msg, variant, icon) => {
          setToastMessage(msg);
          setToastVariant(variant);
          setToastIcon(icon);
          setShowToast(true);
        }}
      />

      <TestEmailModal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
        accounts={emailAccounts}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            const res = await fetch(`/api/email-accounts?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
            if (res.ok) {
              setToastMessage("Email account removed");
              setShowToast(true);
              setEmailAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
            }
          } catch {
            setToastMessage("Failed to remove email account");
            setShowToast(true);
          } finally {
            setDeleteTarget(null);
          }
        }}
        title="Delete Email Account"
        message={`Are you sure you want to delete ${deleteTarget?.email}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
      />
      <HelpPanel isOpen={showHelpPanel} onClose={() => setShowHelpPanel(false)} />
    </div>
  );
}
