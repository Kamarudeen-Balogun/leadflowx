"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { TEMPLATE_STYLES } from "@/lib/email-styles";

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
  // Email accounts
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState<NewAccountForm>(emptyForm);
  const [adding, setAdding] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<EmailAccount | null>(null);

  // Template style
  const [selectedStyle, setSelectedStyle] = useState("professional");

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

  const handleCopySmtpToImap = () => {
    setForm((f) => ({
      ...f,
      imapHost: f.smtpHost || f.imapHost,
      imapPort: f.smtpPort || f.imapPort,
      imapUser: f.smtpUser || f.imapUser,
      imapPass: f.smtpPass || f.imapPass,
    }));
    setToast({ message: "SMTP credentials copied to IMAP", variant: "success", icon: "content_copy" });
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

      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-headline-xl font-bold tracking-tight">Email Setup</h1>
        <p className="text-text-secondary text-sm mt-1">
          Manage email accounts, sender profiles, and template styles
        </p>
      </div>

      <div className="space-y-6">
        {/* ── Email Accounts ──────────────────────────────────────────────── */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-lg">mail</span>
              Email Accounts
            </h2>
            <Button size="sm" onClick={() => setShowAddForm(!showAddForm)}>
              <span className="material-symbols-outlined text-sm">add</span>
              Add Email Account
            </Button>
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
                    type="text"
                    value={form.smtpUser}
                    onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))}
                    placeholder="username"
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
                      <li><strong>Custom domain:</strong> Check your email provider's docs for IMAP host/port. Usually <code className="bg-bg-deep px-1 rounded">imap.yourdomain.com:993</code>.</li>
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
                      type="text"
                      value={form.imapUser}
                      onChange={(e) => setForm((f) => ({ ...f, imapUser: e.target.value }))}
                      placeholder="username"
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
                      <p className="text-xs text-text-secondary capitalize">{acct.provider}</p>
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
                  onClick={() => setSelectedStyle(key)}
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
      </div>
    </div>
  );
}
