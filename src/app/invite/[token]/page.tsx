"use client";

import { useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { getThemePreference } from "@/components/ui/ThemeProvider";

type InviteStatus =
  | "invalid"
  | "used"
  | "revoked"
  | "expired"
  | "already_member"
  | "wrong_account"
  | "unknown";

const STATUS_CONTENT: Record<
  InviteStatus,
  { icon: string; tone: string; title: string; message: string; primary?: { label: string; href: string }; secondary?: { label: string; href: string } }
> = {
  invalid: {
    icon: "link_off",
    tone: "text-red-400",
    title: "Invite not found",
    message:
      "This invite link is invalid. It may have been mistyped, or the invite was deleted. Ask your team admin to send a new one.",
    primary: { label: "Go to sign in", href: "/auth/login" },
  },
  used: {
    icon: "task_alt",
    tone: "text-emerald-400",
    title: "Invite already accepted",
    message:
      "This invite has already been used. If that was you, just sign in to reach your dashboard.",
    primary: { label: "Sign in", href: "/auth/login" },
  },
  revoked: {
    icon: "block",
    tone: "text-amber-400",
    title: "Invite revoked",
    message:
      "This invite was revoked by the team admin and can no longer be used. Ask them to send a fresh invite if you still need access.",
    primary: { label: "Go to sign in", href: "/auth/login" },
  },
  expired: {
    icon: "schedule",
    tone: "text-amber-400",
    title: "Invite expired",
    message:
      "This invite has expired. Invites are valid for 7 days — ask your team admin for a new one.",
    primary: { label: "Go to sign in", href: "/auth/login" },
  },
  already_member: {
    icon: "groups",
    tone: "text-primary",
    title: "You're already on this team",
    message:
      "You already belong to this workspace. Open it from the workspace switcher in the sidebar — you can hop between your own space and this team anytime without them mixing.",
    primary: { label: "Go to my dashboard", href: "/dashboard" },
  },
  wrong_account: {
    icon: "person_off",
    tone: "text-amber-400",
    title: "This invite is for a different email",
    message:
      "You're signed in with an account that doesn't match this invite. Sign out and sign back in with the email the invite was sent to, then open the link again.",
    primary: { label: "Go to sign in", href: "/auth/login" },
    secondary: { label: "Go to my dashboard", href: "/dashboard" },
  },
  unknown: {
    icon: "help",
    tone: "text-text-secondary",
    title: "Something went wrong",
    message: "We couldn't process this invite. Please try again or ask your team admin for a new link.",
    primary: { label: "Go to sign in", href: "/auth/login" },
  },
};

function InviteStatusContent() {
  const searchParams = useSearchParams();
  const [dark, setDark] = useState(true);
  const raw = (searchParams.get("status") || "unknown") as InviteStatus;
  const status: InviteStatus = STATUS_CONTENT[raw] ? raw : "unknown";
  const content = STATUS_CONTENT[status];

  useEffect(() => {
    setDark(getThemePreference());
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Link href="/">
              <img src="/logo.svg" alt="LeadFlowX" className="w-12 h-12 mx-auto mb-3" />
            </Link>
          </div>

          <div className="glass-card p-8 text-center space-y-4">
            <div className="flex justify-center">
              <span className={`material-symbols-outlined text-5xl ${content.tone}`}>{content.icon}</span>
            </div>
            <h1 className="text-xl font-bold text-text-primary">{content.title}</h1>
            <p className="text-sm text-text-secondary leading-relaxed">{content.message}</p>

            <div className="pt-2 space-y-2">
              {content.primary && (
                <Link
                  href={content.primary.href}
                  className="block w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  {content.primary.label}
                </Link>
              )}
              {content.secondary && (
                <Link
                  href={content.secondary.href}
                  className="block w-full py-2.5 rounded-lg border border-border-subtle text-text-secondary text-sm font-medium hover:bg-surface-container-high transition-colors"
                >
                  {content.secondary.label}
                </Link>
              )}
            </div>
          </div>

          <p className="text-center text-xs text-text-secondary/60 mt-6">
            <Link href="/" className="hover:text-text-secondary">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function InviteStatusPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg-deep" />}>
      <InviteStatusContent />
    </Suspense>
  );
}
