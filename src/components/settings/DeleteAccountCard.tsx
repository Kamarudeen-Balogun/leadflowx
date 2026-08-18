"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { BaseModal } from "@/components/modals/BaseModal";

// ─── Danger Zone: request account deletion ────────────────────────────────────
// Self-contained card for the Settings page. Two-step request flow:
//   1. Confirm intent (warning modal).
//   2. Enter the 6-digit code we email, plus an optional reason.
// Submitting creates a PENDING request in the platform-admin queue — nothing is
// deleted and the account stays fully usable until an admin approves. While a
// request is pending, the card shows a banner with a Cancel action.
//
// If the user is the sole owner of a shared workspace, the flow is blocked with
// a pointer to /team to transfer ownership first (checked server-side; never
// strands teammates).

interface BlockingWorkspace {
  id: string;
  name: string;
  memberCount: number;
}

type ToastState = { message: string; variant: "success" | "info" | "error" } | null;

export function DeleteAccountCard() {
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  // Step 1 — confirm intent
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);

  // Blocked (sole owner of a shared workspace)
  const [blockedWorkspaces, setBlockedWorkspaces] = useState<BlockingWorkspace[]>([]);

  // Step 2 — code + reason modal
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [code, setCode] = useState<string[]>(["", "", "", "", "", ""]);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Cancel pending
  const [cancelling, setCancelling] = useState(false);

  // Load current pending state on mount.
  useEffect(() => {
    fetch("/api/account/deletion")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { pending?: unknown }) => setPending(!!d.pending))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Resend cooldown countdown.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const openCodeModal = useCallback(() => {
    setCode(["", "", "", "", "", ""]);
    setReason("");
    setCodeError("");
    setCodeModalOpen(true);
    setResendCooldown(60);
    setTimeout(() => inputRefs.current[0]?.focus(), 50);
  }, []);

  // Step 1 → request the emailed code.
  const requestCode = useCallback(async () => {
    setSendingCode(true);
    setBlockedWorkspaces([]);
    try {
      const res = await fetch("/api/account/deletion/send-code", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.blocked) {
        setConfirmOpen(false);
        setBlockedWorkspaces(data.workspaces || []);
        return;
      }
      if (res.status === 409 && data.pending) {
        setConfirmOpen(false);
        setPending(true);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Could not send the code. Please try again.");
      setConfirmOpen(false);
      openCodeModal();
    } catch (err) {
      setConfirmOpen(false);
      setToast({ message: err instanceof Error ? err.message : "Something went wrong", variant: "error" });
    } finally {
      setSendingCode(false);
    }
  }, [openCodeModal]);

  const resendCode = useCallback(async () => {
    if (resendCooldown > 0) return;
    try {
      const res = await fetch("/api/account/deletion/send-code", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not resend the code.");
      setResendCooldown(60);
      setToast({ message: "A new code is on its way.", variant: "info" });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Could not resend the code.", variant: "error" });
    }
  }, [resendCooldown]);

  // Step 2 → verify code + create the pending request.
  const submitRequest = useCallback(
    async (fullCode: string) => {
      setSubmitting(true);
      setCodeError("");
      try {
        const res = await fetch("/api/account/deletion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: fullCode, reason: reason.trim() || undefined }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.blocked) {
          setCodeModalOpen(false);
          setBlockedWorkspaces(data.workspaces || []);
          return;
        }
        if (res.status === 409 && data.pending) {
          setCodeModalOpen(false);
          setPending(true);
          return;
        }
        if (!res.ok) {
          setCodeError(data.error || "Invalid or expired code.");
          setCode(["", "", "", "", "", ""]);
          setTimeout(() => inputRefs.current[0]?.focus(), 50);
          return;
        }
        setCodeModalOpen(false);
        setPending(true);
        setToast({ message: "Deletion request submitted for review.", variant: "success" });
      } catch {
        setCodeError("Something went wrong. Please try again.");
      } finally {
        setSubmitting(false);
      }
    },
    [reason],
  );

  const cancelRequest = useCallback(async () => {
    setCancelling(true);
    try {
      const res = await fetch("/api/account/deletion", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not cancel the request.");
      setPending(false);
      setToast({ message: "Deletion request cancelled.", variant: "success" });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Could not cancel the request.", variant: "error" });
    } finally {
      setCancelling(false);
    }
  }, []);

  // ── 6-box code entry (mirrors the auth verify-code UX) ──
  const handleCodeChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...code];
    next[index] = digit;
    setCode(next);
    setCodeError("");
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
    if (digit && index === 5) {
      const full = next.join("");
      if (full.length === 6) submitRequest(full);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setCode(next);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6) submitRequest(pasted);
  };

  if (loading) return null;

  const codeComplete = code.every((d) => d);

  return (
    <div className="mt-4">
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          icon={toast.variant === "error" ? "error" : "check_circle"}
          onClose={() => setToast(null)}
        />
      )}

      {pending ? (
        // ── Pending banner ──
        <GlassCard className="!bg-amber-500/5 !border-amber-500/20">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-amber-400 text-xl">hourglass_top</span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Deletion pending review</h3>
                <p className="text-xs text-text-secondary">
                  Your account is still fully usable. We&apos;ll email you once it&apos;s processed. You can cancel any time.
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={cancelRequest} loading={cancelling}>
              Cancel request
            </Button>
          </div>
        </GlassCard>
      ) : (
        // ── Delete account card ──
        <GlassCard className="!bg-red-500/5 !border-red-500/20">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-red-400 text-xl">delete_forever</span>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Delete Account</h3>
                <p className="text-xs text-text-secondary">
                  Request permanent deletion of your account and all data. Reviewed by our team before anything is erased.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => { setBlockedWorkspaces([]); setConfirmOpen(true); }}
              className="!border-red-500/30 !text-red-400 hover:!bg-red-500/10 hover:!border-red-500/50"
            >
              <span className="material-symbols-outlined text-sm mr-1">delete</span>
              Delete Account
            </Button>
          </div>

          {blockedWorkspaces.length > 0 && (
            <div className="mt-3 rounded-lg bg-amber-500/10 border border-amber-500/30 p-3">
              <p className="text-sm text-text-primary font-medium flex items-center gap-1.5">
                <span className="material-symbols-outlined text-amber-400 text-base">group</span>
                Transfer ownership first
              </p>
              <p className="text-xs text-text-secondary mt-1">
                You&apos;re the only owner of {blockedWorkspaces.map((w) => `“${w.name}”`).join(", ")}, which{" "}
                {blockedWorkspaces.length === 1 ? "has" : "have"} other members. Hand ownership to a teammate before
                deleting your account.
              </p>
              <Link
                href="/team"
                className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-primary hover:text-primary-light"
              >
                Go to Team &amp; Sub-Accounts
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </Link>
            </div>
          )}
        </GlassCard>
      )}

      {/* Step 1 — confirm intent */}
      <ConfirmModal
        isOpen={confirmOpen}
        title="Request account deletion?"
        message="We'll email you a verification code to confirm. Your request then goes to our team for review — once approved, your account and ALL of its data are permanently erased. Nothing is deleted until then, and you can cancel while it's pending."
        confirmLabel="Email me a code"
        cancelLabel="Keep my account"
        variant="warning"
        loading={sendingCode}
        onConfirm={requestCode}
        onCancel={() => !sendingCode && setConfirmOpen(false)}
      />

      {/* Step 2 — code + reason */}
      <BaseModal
        isOpen={codeModalOpen}
        onClose={() => !submitting && setCodeModalOpen(false)}
        title="Confirm account deletion"
        description="Enter the 6-digit code we just emailed you."
        size="md"
        closeOnBackdrop={!submitting}
        icon={<span className="material-symbols-outlined text-red-400">delete_forever</span>}
      >
        <div className="space-y-5">
          {codeError && (
            <div className="p-3 rounded-lg bg-error/15 border border-error/30 text-error text-sm">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                {codeError}
              </div>
            </div>
          )}

          <div className="flex justify-center gap-2 sm:gap-3">
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleCodeChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={index === 0 ? handlePaste : undefined}
                disabled={submitting}
                className={`w-11 h-14 text-center text-xl font-bold rounded-lg border-2 bg-bg-deep text-text-primary transition-all duration-200 focus:outline-none ${
                  digit ? "border-primary text-primary" : "border-border-subtle"
                } ${submitting ? "opacity-50 cursor-not-allowed" : "hover:border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary/20"}`}
              />
            ))}
          </div>

          <div>
            <label className="block text-xs text-text-secondary font-medium mb-1.5">
              Reason for leaving <span className="text-text-secondary/60">(optional)</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Help us improve — what made you decide to go?"
              disabled={submitting}
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary resize-y"
            />
          </div>

          <div className="text-center text-sm text-text-secondary pt-2 border-t border-border-subtle">
            Didn&apos;t get the code?{" "}
            <button
              onClick={resendCode}
              disabled={resendCooldown > 0}
              className={`font-medium transition-colors ${
                resendCooldown > 0 ? "text-text-secondary/50 cursor-not-allowed" : "text-primary hover:text-primary-light"
              }`}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
            </button>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCodeModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              onClick={() => submitRequest(code.join(""))}
              loading={submitting}
              disabled={!codeComplete}
              className="!bg-error hover:!bg-error/90"
            >
              Submit request
            </Button>
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
