"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Toast } from "@/components/ui/Toast";
import { LifecycleEmailManager } from "@/components/settings/LifecycleEmailManager";

// ─── Admin: System Emails (Lifecycle) ─────────────────────────────────────────
// Platform-admin editor for the product's OWN lifecycle/marketing emails:
// per-segment variants that rotate per user, a master on/off kill-switch, and
// per-segment pause. Its own dedicated page (not a Settings tab) so there's no
// per-tab gating to get wrong — the whole route is admin-only. This client guard
// (role via /api/settings, bounce non-admins to /dashboard) is defense-in-depth;
// the real guard is server-side requireAdmin() on /api/flow/lifecycle-emails, and
// /flow/layout.tsx marks the section noindex.

export default function AdminLifecycleEmailsPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error"; icon: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { isPlatformAdmin?: boolean }) => {
        if (d.isPlatformAdmin) setAuthorized(true);
        else {
          setAuthorized(false);
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        setAuthorized(false);
        router.replace("/dashboard");
      });
  }, [router]);

  const showToast = useCallback((message: string, variant: "success" | "info", icon: string) => {
    setToast({ message, variant, icon });
  }, []);

  if (authorized === null) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin">progress_activity</span>
      </div>
    );
  }
  if (!authorized) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          icon={toast.icon}
          onClose={() => setToast(null)}
        />
      )}

      <div>
        <h1 className="text-2xl font-bold text-text-primary">System Emails</h1>
        <p className="text-sm text-text-secondary">
          Lifecycle &amp; marketing emails the platform sends to users — per-segment variants, the master
          kill-switch, and per-segment pause. Changes take effect on the next scheduled send.
        </p>
      </div>

      <LifecycleEmailManager showToast={showToast} />
    </div>
  );
}
