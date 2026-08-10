"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { TEMPLATE_STYLES } from "@/lib/email-styles";
import { EmailTemplatesManager } from "@/components/email/EmailTemplatesManager";
import { InboxManager } from "@/components/email/InboxManager";

// ── Types ────────────────────────────────────────────────────────────────────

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

// ── Page ─────────────────────────────────────────────────────────────────────

export default function EmailSetupPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><span className="material-symbols-outlined animate-spin text-text-secondary text-3xl">progress_activity</span></div>}>
      <EmailSetupContent />
    </Suspense>
  );
}

function EmailSetupContent() {
  // Active tab — Inbox is the default/first view; account + template setup lives
  // under the second "Templates & Connection" tab.
  const [activeTab, setActiveTab] = useState<"inbox" | "settings">("inbox");

  // Email accounts
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState<NewAccountForm>(emptyForm);
  const [adding, setAdding] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);

  // Test connection modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testAccountId, setTestAccountId] = useState("");
  const [testToEmail, setTestToEmail] = useState("");
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Check replies
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [replyCheckResult, setReplyCheckResult] = useState<{ checked: number; replies: number; message: string } | null>(null);

  // Gmail OAuth
  const [connectingGmail, setConnectingGmail] = useState(false);
  const searchParams = useSearchParams();
  const router = useRouter();

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    try {
      const res = await fetch('/api/auth/gmail/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      // Redirect to Google OAuth
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setToast({ message: err.message || 'Failed to connect Gmail', variant: "info", icon: "error" });
      setConnectingGmail(false);
    }
  };

  // Template style
  const [selectedStyle, setSelectedStyle] = useState("professional");
  const [savingStyle, setSavingStyle] = useState(false);

  // Toast
  const [toast, setToast] = useState<{
    message: string;
    variant: "success" | "info";
    icon: string;
  } | null>(null);

  // ── Fetch accounts ──────────────────────────────────────────────────────

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/email-accounts");
      if (res.ok) {
        const data = await res.json();
        setAccounts(Array.isArray(data) ? data : data.accounts ?? []);
      }
    } catch {
      // silently fail — empty state handles it
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  // Handle OAuth callback results
  useEffect(() => {
    const gmailConnected = searchParams.get('gmail_connected');
    const error = searchParams.get('error');

    if (gmailConnected === 'true') {
      setToast({ message: "Gmail connected successfully! Replies will be detected automatically.", variant: "success", icon: "check_circle" });
      fetchAccounts();
      // Clean up URL
      router.replace('/email-setup');
    } else if (error) {
      setToast({ message: `Gmail connection failed: ${error}`, variant: "info", icon: "error" });
      router.replace('/email-setup');
    }
  }, [searchParams, router, fetchAccounts]);

  // ── Fetch settings (selected style) ─────────────────────────────────────

  useEffect(() => {
    fetchAccounts();

    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, string>) => {
        if (data.emailTemplateStyle && data.emailTemplateStyle in TEMPLATE_STYLES) {
          setSelectedStyle(data.emailTemplateStyle);
        }
      })
      .catch(() => {});
  }, [fetchAccounts]);

  // Persist the chosen template style. Optimistically update the UI, then save;
  // revert on failure so the picker never lies about what's stored.
  const handleSelectStyle = async (key: string) => {
    const previous = selectedStyle;
    if (key === previous) return;
    setSelectedStyle(key);
    setSavingStyle(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailTemplateStyle: key }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setToast({ message: "Template style saved", variant: "success", icon: "check_circle" });
    } catch {
      setSelectedStyle(previous);
      setToast({ message: "Couldn't save template style", variant: "info", icon: "error" });
    } finally {
      setSavingStyle(false);
    }
  };

  // ── Add/Edit account ────────────────────────────────────────────────────

  const [editingAccount, setEditingAccount] = useState<EmailAccount | null>(null);
  const [detectingImap, setDetectingImap] = useState(false);
  const [showImapHelp, setShowImapHelp] = useState(false);

  const handleAutoDetectImap = async () => {
    if (!form.email) {
      setToast({ message: "Enter an email address first", variant: "info", icon: "info" });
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
          setToast({ message: `IMAP detected: ${data.imapHost}:${data.imapPort}`, variant: "success", icon: "check_circle" });
        } else {
          setToast({ message: "IMAP host guessed but could not verify connection", variant: "info", icon: "info" });
        }
      } else {
        setToast({ message: "Could not detect IMAP settings", variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "IMAP detection failed", variant: "info", icon: "error" });
    } finally {
      setDetectingImap(false);
    }
  };

  const handleCopySmtpToImap = async () => {
    // Only copy credentials (user/pass) — derive IMAP host/port from known defaults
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
      } catch {
        // fall through to empty
      }
    }

    setForm((f) => ({
      ...f,
      imapHost: imapHost || f.imapHost,
      imapPort: imapPort || f.imapPort,
      imapUser: f.smtpUser || f.email || f.imapUser,
      imapPass: f.smtpPass || f.imapPass,
    }));
    setToast({ message: "SMTP credentials copied to IMAP, host auto-detected", variant: "success", icon: "content_copy" });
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
        setToast({ 
          message: editingAccount ? "Email account updated" : "Email account added", 
          variant: "success", 
          icon: "check_circle" 
        });
        setForm(emptyForm);
        setShowAddForm(false);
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
      smtpPass: "", // Don't load password for security
      imapHost: acct.imapHost || "",
      imapPort: acct.imapPort ? String(acct.imapPort) : "",
      imapUser: acct.imapUser || "",
      imapPass: "", // Don't load password for security
    });
    setShowAddForm(true);
  };

  // ── Delete account ──────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/email-accounts?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToast({ message: "Email account removed", variant: "success", icon: "delete" });
        setAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      }
    } catch {
      // fail silently
    } finally {
      setDeleteTarget(null);
    }
  };

  // ── Test email connection ─────────────────────────────────────────────

  const openTestModal = () => {
    setTestAccountId(accounts[0]?.id || "");
    setTestToEmail("");
    setTestResult(null);
    setShowTestModal(true);
  };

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
    } catch (e: any) {
      setTestResult({ ok: false, message: "Network error — could not reach the server" });
    } finally {
      setTestSending(false);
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
      setReplyCheckResult({ checked: 0, replies: 0, message: "Network error — could not reach the server" });
    } finally {
      setCheckingReplies(false);
    }
  };


  // ── Render ──────────────────────────────────────────────────────────────

  const inputClass =
    "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container";

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      {toast && (
        <Toast
          message={toast.message}
          icon={toast.icon}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Email Account"
        message={`Are you sure you want to remove ${deleteTarget?.email ?? "this account"}? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Test Connection Modal */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface-container border border-border-subtle rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">science</span>
                Test Email Connection
              </h3>
              <button
                onClick={() => setShowTestModal(false)}
                className="text-text-secondary hover:text-text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <p className="text-xs text-text-secondary">
              Send a test email to verify your SMTP configuration is working correctly.
            </p>

            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                From Account
              </label>
              <select
                value={testAccountId}
                onChange={(e) => setTestAccountId(e.target.value)}
                className={inputClass}
              >
                {accounts.map((acct) => (
                  <option key={acct.id} value={acct.id}>
                    {acct.email} ({acct.provider})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                Send Test Email To
              </label>
              <input
                type="email"
                value={testToEmail}
                onChange={(e) => setTestToEmail(e.target.value)}
                placeholder="recipient@example.com"
                className={inputClass}
              />
            </div>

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
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setShowTestModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSendTestEmail}
                disabled={testSending || !testAccountId || !testToEmail}
              >
                {testSending ? (
                  <>
                    <span className="material-symbols-outlined text-sm animate-spin mr-1">progress_activity</span>
                    Sending...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">send</span>
                    Send Test Email
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Page header */}
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary transition-colors mb-3"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to Dashboard
        </Link>
        <h1 className="text-headline-xl font-bold tracking-tight">Email Setup</h1>
        <p className="text-text-secondary text-sm mt-1">
          Read and reply to lead messages, and manage email accounts and template styles
        </p>
      </div>

      {/* ── Tabs ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 mb-6 border-b border-border-subtle">
        <button
          onClick={() => setActiveTab("inbox")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium -mb-px border-b-2 transition-colors ${
            activeTab === "inbox"
              ? "border-primary text-text-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          }`}
        >
          <span className="material-symbols-outlined text-base">inbox</span>
          Inbox
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium -mb-px border-b-2 transition-colors ${
            activeTab === "settings"
              ? "border-primary text-text-primary"
              : "border-transparent text-text-secondary hover:text-text-primary"
          }`}
        >
          <span className="material-symbols-outlined text-base">tune</span>
          Templates &amp; Connection
        </button>
      </div>

      {/* ── Tab 1: Inbox ──────────────────────────────────────────────────── */}
      {activeTab === "inbox" && <InboxManager />}

      {/* ── Tab 2: Templates & Connection ─────────────────────────────────── */}
      {activeTab === "settings" && (
      <div className="space-y-6">
        {/* ── Email Accounts ──────────────────────────────────────────────── */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">mail</span>
              Email Accounts
            </h2>
            <div className="flex items-center gap-2">
              {accounts.length > 0 && (
                <>
                  <Button variant="secondary" size="sm" onClick={handleCheckReplies} disabled={checkingReplies}>
                    <span className={`material-symbols-outlined text-sm ${checkingReplies ? "animate-spin" : ""}`}>
                      {checkingReplies ? "progress_activity" : "inbox"}
                    </span>
                    {checkingReplies ? "Checking..." : "Check Replies"}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={openTestModal}>
                    <span className="material-symbols-outlined text-sm">science</span>
                    Test Connection
                  </Button>
                </>
              )}
              <Button size="sm" onClick={() => setShowAddForm(!showAddForm)}>
                <span className="material-symbols-outlined text-sm">add</span>
                Add Email Account
              </Button>
              <Button variant="secondary" size="sm" onClick={handleConnectGmail} disabled={connectingGmail}>
                <span className="material-symbols-outlined text-sm">mail</span>
                {connectingGmail ? "Connecting..." : "Connect Gmail"}
              </Button>
            </div>
          </div>

          {/* Add/Edit account form */}
          {showAddForm && (
            <div className="mb-4 p-4 rounded-lg border border-border-subtle bg-surface-container/40 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold">
                  {editingAccount ? "Edit Email Account" : "Add Email Account"}
                </h3>
                {editingAccount && (
                  <span className="text-xs text-text-secondary">
                    Updating: {editingAccount.email}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="you@company.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    Provider
                  </label>
                  <select
                    value={form.provider}
                    onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="smtp">SMTP</option>
                    <option value="gmail">Gmail</option>
                    <option value="outlook">Outlook</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    SMTP Host
                  </label>
                  <input
                    type="text"
                    value={form.smtpHost}
                    onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))}
                    placeholder="smtp.example.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    SMTP Port
                  </label>
                  <input
                    type="text"
                    value={form.smtpPort}
                    onChange={(e) => setForm((f) => ({ ...f, smtpPort: e.target.value }))}
                    placeholder="587"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    SMTP User
                  </label>
                  <input
                    type="email"
                    value={form.smtpUser}
                    onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))}
                    placeholder={form.email || "you@company.com"}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                    SMTP Password
                  </label>
                  <input
                    type="password"
                    value={form.smtpPass}
                    onChange={(e) => setForm((f) => ({ ...f, smtpPass: e.target.value }))}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* IMAP Settings for Reply Detection */}
              <div className="mt-6 pt-6 border-t border-border-subtle">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <span className="material-symbols-outlined text-base text-secondary">inbox</span>
                    IMAP Settings (for reply detection)
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoDetectImap}
                      disabled={detectingImap}
                      className="text-xs text-primary hover:text-primary-light flex items-center gap-1 disabled:opacity-50"
                    >
                      {detectingImap ? (
                        <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                      ) : (
                        <span className="material-symbols-outlined text-sm">search</span>
                      )}
                      {detectingImap ? "Detecting..." : "Auto-detect"}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySmtpToImap}
                      className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">content_copy</span>
                      Copy from SMTP
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowImapHelp(!showImapHelp)}
                      className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-sm">help</span>
                      Help
                    </button>
                  </div>
                </div>

                {showImapHelp && (
                  <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-text-secondary space-y-2">
                    <p className="font-semibold text-text-primary">IMAP Setup Help</p>
                    <p>IMAP lets LeadFlowX detect replies to your outreach emails automatically.</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li><strong>Gmail:</strong> Use an App Password (not your regular password). Enable 2FA → Google Account → Security → App Passwords.</li>
                      <li><strong>Outlook/Hotmail:</strong> Use your account password or App Password if 2FA is enabled.</li>
                      <li><strong>Yahoo:</strong> Generate an App Password at Account Security → Generate app password.</li>
                      <li><strong>Custom domain:</strong> Check your email provider docs for IMAP host/port. Usually <code className="bg-bg-deep px-1 rounded">imap.yourdomain.com:993</code>.</li>
                    </ul>
                    <p>Most providers use port <strong>993</strong> with SSL/TLS. The &quot;Auto-detect&quot; button will try to find the correct settings for you.</p>
                  </div>
                )}

                <p className="text-xs text-text-secondary mb-4">
                  Required for detecting email replies. Use the same credentials as SMTP if unsure.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                      IMAP Host
                    </label>
                    <input
                      type="text"
                      value={form.imapHost}
                      onChange={(e) => setForm((f) => ({ ...f, imapHost: e.target.value }))}
                      placeholder="imap.example.com"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                      IMAP Port
                    </label>
                    <input
                      type="text"
                      value={form.imapPort}
                      onChange={(e) => setForm((f) => ({ ...f, imapPort: e.target.value }))}
                      placeholder="993"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                      IMAP User
                    </label>
                    <input
                      type="email"
                      value={form.imapUser}
                      onChange={(e) => setForm((f) => ({ ...f, imapUser: e.target.value }))}
                      placeholder={form.email || "you@company.com"}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                      IMAP Password
                    </label>
                    <input
                      type="password"
                      value={form.imapPass}
                      onChange={(e) => setForm((f) => ({ ...f, imapPass: e.target.value }))}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button 
                  variant="secondary" 
                  size="sm" 
                  onClick={() => { 
                    setShowAddForm(false); 
                    setForm(emptyForm);
                    setEditingAccount(null);
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={handleAddAccount} disabled={adding || !form.email}>
                  {adding ? (editingAccount ? "Updating..." : "Adding...") : (editingAccount ? "Update Account" : "Add Account")}
                </Button>
              </div>
            </div>
          )}

          {/* Account list */}
          {loadingAccounts ? (
            <div className="flex items-center justify-center py-8">
              <span className="material-symbols-outlined animate-spin text-text-secondary">progress_activity</span>
            </div>
          ) : accounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="material-symbols-outlined text-4xl text-text-secondary/40 mb-3">mail_off</span>
              <p className="text-sm text-text-secondary">No email accounts connected</p>
              <p className="text-xs text-text-secondary/60 mt-1">
                Add an account to start sending outreach emails
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {accounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border-subtle bg-surface-container/30 hover:bg-surface-container/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-sm">mail</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">{acct.email}</p>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-text-secondary capitalize">{acct.provider}</p>
                        {'oauthRefreshToken' in acct && acct.oauthRefreshToken && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30">
                            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                            OAuth
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleEditAccount(acct)}
                      className="text-primary hover:text-primary-light hover:border-primary/40"
                    >
                      <span className="material-symbols-outlined text-sm">edit</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDeleteTarget(acct)}
                      className="text-red-400 hover:text-red-300 hover:border-red-400/40"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Reply check result */}
        {replyCheckResult && (
          <GlassCard>
            <div className={`flex items-start gap-3 p-3 rounded-lg ${
              replyCheckResult.replies > 0
                ? "bg-tertiary/5 border border-tertiary/20"
                : replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network")
                  ? "bg-red-500/5 border border-red-500/20"
                  : "bg-surface-container/50 border border-border-subtle"
            }`}>
              <span className={`material-symbols-outlined text-lg mt-0.5 ${
                replyCheckResult.replies > 0 ? "text-tertiary" :
                replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network") ? "text-red-400" : "text-text-secondary"
              }`}>
                {replyCheckResult.replies > 0 ? "mark_email_read" : replyCheckResult.message.startsWith("Failed") || replyCheckResult.message.startsWith("Network") ? "error" : "inbox"}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary">{replyCheckResult.message}</p>
                <p className="text-xs text-text-secondary mt-0.5">
                  {replyCheckResult.checked} email(s) scanned {replyCheckResult.replies > 0 ? `• ${replyCheckResult.replies} reply(ies) found and processed` : "• no new replies"}
                </p>
              </div>
              <button onClick={() => setReplyCheckResult(null)} className="text-text-secondary hover:text-text-primary shrink-0">
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          </GlassCard>
        )}

        {/* ── Template Style Preview ──────────────────────────────────────── */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">palette</span>
            Template Style
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Choose a visual style for your outreach emails.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(TEMPLATE_STYLES).map(([key, style]) => {
              const isSelected = selectedStyle === key;
              return (
                <button
                  key={key}
                  onClick={() => handleSelectStyle(key)}
                  disabled={savingStyle}
                  className={`text-left rounded-xl border-2 transition-all duration-200 overflow-hidden cursor-pointer ${
                    isSelected
                      ? "border-primary shadow-lg shadow-primary/10"
                      : "border-border-subtle hover:border-text-secondary/40"
                  }`}
                >
                  {/* Mini email preview */}
                  <div className="p-3" style={{ background: "#f4f4f7" }}>
                    <div
                      className="rounded-md overflow-hidden"
                      style={{ background: style.colors.bg }}
                    >
                      {/* Header bar */}
                      <div
                        className="px-3 py-2"
                        style={{ background: style.colors.header }}
                      >
                        <span className="text-[10px] font-bold text-white tracking-tight">
                          LeadFlowX
                        </span>
                      </div>
                      {/* Body */}
                      <div className="px-3 py-2 space-y-1.5">
                        <div
                          className="h-1.5 rounded-full w-3/4"
                          style={{ background: style.colors.accent, opacity: 0.25 }}
                        />
                        <div className="h-1 rounded-full w-full bg-gray-200" />
                        <div className="h-1 rounded-full w-5/6 bg-gray-200" />
                        <div
                          className="mt-2 inline-block px-2 py-0.5 rounded text-[8px] font-semibold text-white"
                          style={{ background: style.colors.accent }}
                        >
                          CTA Button
                        </div>
                      </div>
                      {/* Footer */}
                      <div className="px-3 py-1.5 border-t border-gray-100">
                        <div className="h-0.5 w-1/2 mx-auto rounded bg-gray-200" />
                      </div>
                    </div>
                  </div>

                  {/* Label */}
                  <div className="px-3 py-2 bg-surface-container/40">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{style.name}</p>
                      {isSelected && (
                        <span className="material-symbols-outlined text-primary text-sm">
                          check_circle
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-text-secondary leading-tight mt-0.5">
                      {style.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* ── Custom Template Manager ─────────────────────────────────────── */}
        {/* The full CRUD editor (create/edit/delete, set-default, live preview),
            consolidated here from the old Settings → Email tab. Its showToast
            signature matches this page's toast state exactly. */}
        <GlassCard>
          <EmailTemplatesManager showToast={(message, variant, icon) => setToast({ message, variant, icon })} />
        </GlassCard>
      </div>
      )}
    </div>
  );
}
