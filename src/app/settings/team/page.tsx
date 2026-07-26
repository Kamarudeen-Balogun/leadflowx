"use client";

import { useState, useEffect, useCallback } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { BaseModal } from "@/components/modals/BaseModal";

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
      loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleRevokeInvite = async (id: string) => {
    await fetch(`/api/team/invite?id=${id}`, { method: "DELETE" });
    loadData();
  };

  const handleChangeRole = async (userId: string, role: string) => {
    const res = await fetch("/api/team/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (res.ok) loadData();
  };

  const handleRemoveMember = async (userId: string) => {
    if (!confirm("Remove this team member? They will lose access.")) return;
    const res = await fetch(`/api/team/members?userId=${userId}`, { method: "DELETE" });
    if (res.ok) loadData();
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
        <Button variant="primary" onClick={() => setShowInvite(true)}>
          <span className="material-symbols-outlined text-sm mr-1">person_add</span>
          Invite
        </Button>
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
                ) : (
                  <select
                    value={m.role}
                    onChange={(e) => handleChangeRole(m.id, e.target.value)}
                    className="text-xs bg-surface-container border border-border-subtle rounded-lg px-2 py-1 text-text-primary"
                  >
                    <option value="admin">Admin</option>
                    <option value="viewer">Viewer</option>
                  </select>
                )}
                {m.role !== "owner" && (
                  <button
                    onClick={() => handleRemoveMember(m.id)}
                    className="p-1 rounded-lg hover:bg-error/10 text-text-secondary hover:text-error transition-colors"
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
                <button
                  onClick={() => handleRevokeInvite(inv.id)}
                  className="text-xs text-text-secondary hover:text-error transition-colors px-2 py-1"
                >
                  Revoke
                </button>
              </div>
            ))}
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
    </div>
  );
}
