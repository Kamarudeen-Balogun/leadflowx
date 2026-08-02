"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { BaseModal } from "@/components/modals/BaseModal";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { Toast } from "@/components/ui/Toast";

interface Member {
  id: string;
  email: string;
  name: string | null;
  role: string;
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

interface Invite {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

type ToastState = { message: string; variant: "success" | "info" | "error" | "warning"; icon: string };

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("viewer");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountType, setAccountType] = useState("organization");
  const [userRole, setUserRole] = useState<string>("viewer");
  // Whether the active workspace is the user's own personal/home org. You can
  // leave a company you joined, but never your own root workspace.
  const [isHomeWorkspace, setIsHomeWorkspace] = useState(true);
  const [showLeave, setShowLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);

  // Per-row pending states so each button shows its own spinner.
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);

  // Only owners and admins can manage the team. Viewers get a read-only view.
  const canManage = userRole === "owner" || userRole === "admin";

  const loadData = useCallback(async () => {
    try {
      const [membersRes, invitesRes, subRes] = await Promise.all([
        fetch("/api/team/members"),
        fetch("/api/team/invite"),
        fetch("/api/subscription"),
      ]);

      if (membersRes.ok) setMembers(await membersRes.json());
      if (invitesRes.ok) setInvites(await invitesRes.json());
      if (subRes.ok) {
        const data = await subRes.json();
        setAccountType(data.accountType || "organization");
        setUserRole(data.userRole || "viewer");
        setIsHomeWorkspace(data.isHomeWorkspace !== false);
      }
    } catch {
      setError("Failed to load team data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleInvite = async () => {
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send invite");
      setShowInvite(false);
      setInviteEmail("");
      setInviteRole("viewer");
      setToast({
        message: data.emailSent === false
          ? `Invite created for ${data.email || inviteEmail}, but the email couldn't be sent.`
          : `Invite sent to ${inviteEmail}.`,
        variant: data.emailSent === false ? "warning" : "success",
        icon: data.emailSent === false ? "warning" : "check_circle",
      });
      loadData();
    } catch (err: any) {
      setError(err.message);
      setToast({ message: err.message || "Failed to send invite", variant: "error", icon: "error" });
    } finally {
      setSending(false);
    }
  };

  const handleRevokeInvite = async (id: string, email: string) => {
    setRevokingId(id);
    try {
      const res = await fetch(`/api/team/invite?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to revoke invite");
      }
      setToast({ message: `Invite to ${email} revoked.`, variant: "success", icon: "check_circle" });
      await loadData();
    } catch (err: any) {
      setToast({ message: err.message || "Failed to revoke invite", variant: "error", icon: "error" });
    } finally {
      setRevokingId(null);
    }
  };

  const handleChangeRole = async (userId: string, role: string) => {
    setChangingRoleId(userId);
    try {
      const res = await fetch("/api/team/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to update role");
      }
      setToast({ message: "Role updated.", variant: "success", icon: "check_circle" });
      await loadData();
    } catch (err: any) {
      setToast({ message: err.message || "Failed to update role", variant: "error", icon: "error" });
    } finally {
      setChangingRoleId(null);
    }
  };

  const confirmRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const res = await fetch(`/api/team/members?userId=${removeTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to remove member");
      }
      setToast({
        message: `${removeTarget.name || removeTarget.email} removed from the team.`,
        variant: "success",
        icon: "check_circle",
      });
      setRemoveTarget(null);
      await loadData();
    } catch (err: any) {
      setToast({ message: err.message || "Failed to remove member", variant: "error", icon: "error" });
    } finally {
      setRemoving(false);
    }
  };

  const confirmLeaveWorkspace = async () => {
    setLeaving(true);
    try {
      const res = await fetch("/api/workspace/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to leave workspace");
      setShowLeave(false);
      setToast({ message: "You left the workspace.", variant: "success", icon: "check_circle" });
      // Active workspace fell back to home — refresh so every view re-scopes.
      window.location.href = "/dashboard";
    } catch (err: any) {
      setToast({ message: err.message || "Failed to leave workspace", variant: "error", icon: "error" });
      setLeaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin">progress_activity</span>
      </div>
    );
  }

  if (accountType === "individual") {
    return (
      <div className="max-w-3xl mx-auto animate-fade-in">
        <h1 className="text-headline-xl font-bold tracking-tight mb-2">Team</h1>
        <GlassCard className="text-center py-12">
          <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">groups</span>
          <h2 className="text-lg font-bold mb-2">Team features are for Organization accounts</h2>
          <p className="text-sm text-text-secondary mb-6 max-w-md mx-auto">
            Upgrade to an Organization account to invite team members, assign roles, and collaborate on your pipeline.
          </p>
          {userRole === "owner" ? (
            <Button
              variant="primary"
              onClick={async () => {
                const res = await fetch("/api/subscription", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ accountType: "organization" }),
                });
                if (res.ok) {
                  setAccountType("organization");
                  loadData();
                }
              }}
            >
              Upgrade to Organization
            </Button>
          ) : (
            <p className="text-xs text-text-secondary">Ask the account owner to upgrade to an Organization plan.</p>
          )}
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">Team</h1>
          <p className="text-text-secondary text-sm mt-1">
            {members.length} member{members.length !== 1 ? "s" : ""}
          </p>
        </div>
        {canManage && (
          <Button variant="primary" onClick={() => setShowInvite(true)}>
            <span className="material-symbols-outlined text-sm mr-1">person_add</span>
            Invite
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-error/10 border border-error/20 text-error text-sm">
          {error}
        </div>
      )}

      {/* Members */}
      <GlassCard className="mb-4">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-lg">group</span>
          Members
        </h3>
        <div className="space-y-3">
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
              <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0 text-primary font-bold text-sm">
                {m.name?.[0]?.toUpperCase() || m.email[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary truncate">{m.name || m.email}</p>
                <p className="text-xs text-text-secondary truncate">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {m.role === "owner" ? (
                  <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-1 rounded-full">Owner</span>
                ) : canManage ? (
                  <select
                    value={m.role}
                    disabled={changingRoleId === m.id}
                    onChange={(e) => handleChangeRole(m.id, e.target.value)}
                    className="text-xs bg-surface-container border border-border-subtle rounded-lg px-2 py-1 text-text-primary disabled:opacity-50"
                  >
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                ) : (
                  <span className="text-xs font-medium text-text-secondary capitalize bg-surface-container-high px-2 py-1 rounded-full">
                    {m.role}
                  </span>
                )}
                {canManage && m.role !== "owner" && (
                  <button
                    onClick={() => setRemoveTarget(m)}
                    disabled={changingRoleId === m.id}
                    className="p-1 rounded-lg hover:bg-error/10 text-text-secondary hover:text-error transition-colors disabled:opacity-50"
                    title="Remove member"
                  >
                    <span className="material-symbols-outlined text-lg">close</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Pending Invites */}
      {invites.length > 0 && (
        <GlassCard>
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-text-secondary text-lg">schedule_send</span>
            Pending Invites
          </h3>
          <div className="space-y-3">
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center shrink-0 text-text-secondary">
                  <span className="material-symbols-outlined text-lg">mail</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary truncate">{inv.email}</p>
                  <p className="text-xs text-text-secondary">
                    Invited as {inv.role} · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                {canManage && (
                  <button
                    onClick={() => handleRevokeInvite(inv.id, inv.email)}
                    disabled={revokingId === inv.id}
                    className="text-xs text-text-secondary hover:text-error transition-colors px-2 py-1 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    {revokingId === inv.id && (
                      <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    )}
                    {revokingId === inv.id ? "Revoking…" : "Revoke"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Leave workspace — only for members who joined a company (not their own
          home org) and aren't the owner. Owners must transfer ownership first. */}
      {!isHomeWorkspace && userRole !== "owner" && (
        <GlassCard className="mt-4 border-error/20">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-text-primary">Leave this workspace</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                You'll lose access to this company's leads and data. Your personal workspace is unaffected.
              </p>
            </div>
            <Button variant="secondary" onClick={() => setShowLeave(true)} className="shrink-0">
              <span className="material-symbols-outlined text-sm mr-1">logout</span>
              Leave
            </Button>
          </div>
        </GlassCard>
      )}

      {/* Invite Modal */}
      <BaseModal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite Team Member">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Email</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-border-subtle text-text-primary text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-border-subtle text-text-primary text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            >
              <option value="viewer">Viewer — can view leads & data</option>
              <option value="admin">Admin — full access, no billing</option>
            </select>
          </div>
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowInvite(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              disabled={!inviteEmail || sending}
              onClick={handleInvite}
            >
              {sending ? "Sending..." : "Send Invite"}
            </Button>
          </div>
        </div>
      </BaseModal>

      {/* Remove member confirmation */}
      <ConfirmDialog
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemoveMember}
        variant="danger"
        title="Remove team member"
        confirmLabel="Remove"
        loading={removing}
        message={
          <>
            Remove <span className="font-semibold text-text-primary">{removeTarget?.name || removeTarget?.email}</span> from
            the team? They will immediately lose access to this workspace.
          </>
        }
      />

      {/* Leave workspace confirmation */}
      <ConfirmDialog
        isOpen={showLeave}
        onClose={() => setShowLeave(false)}
        onConfirm={confirmLeaveWorkspace}
        variant="danger"
        title="Leave workspace"
        confirmLabel="Leave"
        loading={leaving}
        message="You'll immediately lose access to this company's leads and data. You can be re-invited later. Your personal workspace stays intact."
      />

      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          icon={toast.icon}
          onClose={() => setToast(null)}
        />
      )}    </div>
  );
}
