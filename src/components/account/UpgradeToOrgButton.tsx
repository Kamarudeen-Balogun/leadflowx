"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

interface UpgradeToOrgButtonProps {
  /** Button label. */
  label?: string;
  size?: "sm" | "md";
  className?: string;
  /**
   * Called after a successful upgrade. When omitted, the router is refreshed so
   * server components (e.g. the /chat gate) re-evaluate against the new account
   * type. Client pages that hold their own state pass a callback instead.
   */
  onUpgraded?: () => void;
}

/**
 * Shared "Upgrade to Organization" control used on /team, /subscription and the
 * /chat gate. Wraps the PATCH in a warning confirmation (the switch is one-way —
 * enforced server-side in /api/subscription) and surfaces a loading spinner so
 * the transition no longer looks "dead".
 */
export function UpgradeToOrgButton({
  label = "Upgrade to Organization",
  size = "md",
  className,
  onUpgraded,
}: UpgradeToOrgButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doUpgrade = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/subscription", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountType: "organization" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upgrade failed. Please try again.");
      setConfirming(false);
      if (onUpgraded) onUpgraded();
      else router.refresh();
    } catch (e: any) {
      // Close the modal so the inline error is visible (it renders in normal
      // flow, behind the modal overlay otherwise).
      setConfirming(false);
      setError(e.message || "Upgrade failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant="primary"
        size={size}
        className={className}
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
      >
        {label}
      </Button>

      <ConfirmModal
        isOpen={confirming}
        variant="warning"
        title="Upgrade to Organization?"
        message="This unlocks team members, roles, sub-accounts, and Chat. It's a one-way change — an Organization account can't be switched back to Individual."
        confirmLabel="Upgrade permanently"
        cancelLabel="Cancel"
        loading={loading}
        onConfirm={doUpgrade}
        onCancel={() => {
          if (!loading) setConfirming(false);
        }}
      />

      {error && <p className="text-xs text-error mt-2">{error}</p>}
    </>
  );
}
