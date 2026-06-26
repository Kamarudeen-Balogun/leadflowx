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
}

interface SenderProfile {
  senderName: string;
  senderTitle: string;
  senderCompany: string;
}

interface NewAccountForm {
  email: string;
  provider: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
}

const emptyForm: NewAccountForm = {
  email: "",
  provider: "smtp",
  smtpHost: "",
  smtpPort: "",
  smtpUser: "",
  smtpPass: "",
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

  // Sender profile
  const [sender, setSender] = useState<SenderProfile>({
    senderName: "",
    senderTitle: "",
    senderCompany: "",
  });
  const [savingSender, setSavingSender] = useState(false);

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

  // ── Fetch settings (sender profile + selected style) ────────────────────

  useEffect(() => {
    fetchAccounts();

    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, string>) => {
        setSender((prev) => ({
          senderName: data.senderName ?? prev.senderName,
          senderTitle: data.senderTitle ?? prev.senderTitle,
          senderCompany: data.senderCompany ?? prev.senderCompany,
        }));
        if (data.emailTemplateStyle && data.emailTemplateStyle in TEMPLATE_STYLES) {
          setSelectedStyle(data.emailTemplateStyle);
        }
      })
      .catch(() => {});
  }, [fetchAccounts]);

  // ── Add/Edit account ────────────────────────────────────────────────────

  const [editingAccount, setEditingAccount] = useState<EmailAccount | null>(null);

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

  // ── Save sender profile ─────────────────────────────────────────────────

  const handleSaveSender = async () => {
    setSavingSender(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sender, emailTemplateStyle: selectedStyle }),
      });
      if (res.ok) {
        setToast({ message: "Sender profile saved", variant: "success", icon: "check_circle" });
      } else {
        setToast({ message: "Failed to save sender profile", variant: "info", icon: "error" });
      }
    } catch {
      setToast({ message: "Failed to save sender profile", variant: "info", icon: "error" });
    } finally {
      setSavingSender(false);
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
              <div className="flex justify-end gap-2 pt-1">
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

        {/* ── Sender Profile ──────────────────────────────────────────────── */}
        <GlassCard>
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary-light text-lg">badge</span>
            Sender Profile
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            These details are used as defaults when creating outreach sequences.
          </p>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                Sender Name
              </label>
              <input
                type="text"
                value={sender.senderName}
                onChange={(e) => setSender((s) => ({ ...s, senderName: e.target.value }))}
                placeholder="John Doe"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                Sender Title
              </label>
              <input
                type="text"
                value={sender.senderTitle}
                onChange={(e) => setSender((s) => ({ ...s, senderTitle: e.target.value }))}
                placeholder="Head of Sales"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                Sender Company
              </label>
              <input
                type="text"
                value={sender.senderCompany}
                onChange={(e) => setSender((s) => ({ ...s, senderCompany: e.target.value }))}
                placeholder="Acme Inc."
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end mt-4">
            <Button variant="primary" onClick={handleSaveSender} disabled={savingSender}>
              {savingSender ? "Saving..." : "Save Profile"}
            </Button>
          </div>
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
