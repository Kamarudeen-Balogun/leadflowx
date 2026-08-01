"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";

interface Step {
  key: string;
  title: string;
  description: string;
  href: string;
  icon: string;
  cta: string;
}

// Each onboarding use-case maps to a concrete next action so the dashboard
// reflects what the user said they came here to do. Ordering follows the order
// the user selected their use cases in — most-wanted first.
const STEP_BY_USE_CASE: Record<string, Step> = {
  lead_capture: {
    key: "lead_capture",
    title: "Set up lead capture",
    description: "Create a capture link or QR code and start collecting leads.",
    href: "/settings/capture",
    icon: "qr_code_2",
    cta: "Create capture link",
  },
  email_outreach: {
    key: "email_outreach",
    title: "Connect an email account",
    description: "Connect Gmail or SMTP so sequences can send on your behalf.",
    href: "/email-setup",
    icon: "mail",
    cta: "Connect email",
  },
  scheduling: {
    key: "scheduling",
    title: "Set up your booking page",
    description: "Share a booking link so leads can schedule meetings with you.",
    href: "/settings/scheduling",
    icon: "calendar_month",
    cta: "Configure scheduling",
  },
  crm: {
    key: "crm",
    title: "Organize your pipeline",
    description: "Review your pipeline stages and move leads through them.",
    href: "/pipeline",
    icon: "view_kanban",
    cta: "Open pipeline",
  },
  analytics: {
    key: "analytics",
    title: "Track your performance",
    description: "See conversion, email, and meeting metrics as leads roll in.",
    href: "/dashboard",
    icon: "insights",
    cta: "View analytics",
  },
};

// Always-useful step regardless of selection: activate the workflow we seeded.
const AUTOMATION_STEP: Step = {
  key: "automation",
  title: "Turn on your automation",
  description: "We set up a starter workflow for your business — activate it.",
  href: "/workflows",
  icon: "bolt",
  cta: "Review workflows",
};

export function OnboardingNextSteps() {
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // Locally remember dismissal so the panel doesn't nag on every visit.
    try {
      if (localStorage.getItem("leadflow:hide-next-steps") === "1") {
        setDismissed(true);
      }
    } catch {
      /* localStorage unavailable — ignore */
    }

    (async () => {
      try {
        const res = await fetch("/api/onboarding");
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;

        let useCases: string[] = [];
        const raw = data?.profile?.useCases;
        if (Array.isArray(raw)) useCases = raw;
        else if (typeof raw === "string") {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) useCases = parsed;
          } catch {
            /* not JSON — leave empty */
          }
        }

        const ordered = useCases
          .map((uc) => STEP_BY_USE_CASE[uc])
          .filter(Boolean) as Step[];

        // Always surface the automation step, but don't duplicate.
        const withAutomation = [...ordered, AUTOMATION_STEP];
        setSteps(withAutomation.slice(0, 4));
      } catch {
        /* best-effort — panel simply won't render */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem("leadflow:hide-next-steps", "1");
    } catch {
      /* ignore */
    }
  };

  if (dismissed || !steps || steps.length === 0) return null;

  return (
    <GlassCard className="overflow-hidden">
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <div>
          <h2 className="text-sm sm:text-headline-md font-semibold">Recommended next steps</h2>
          <p className="text-text-secondary text-[11px] sm:text-xs mt-0.5">
            Based on what you told us during setup
          </p>
        </div>
        <button
          onClick={handleDismiss}
          className="p-1.5 rounded-lg hover:bg-surface-container-high transition-colors text-text-secondary"
          title="Dismiss"
        >
          <span className="material-symbols-outlined text-lg">close</span>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
        {steps.map((step) => (
          <Link
            key={step.key}
            href={step.href}
            className="flex items-start gap-3 p-3 rounded-xl border border-border-subtle bg-surface-container hover:bg-surface-container-high hover:border-primary/30 transition-all group"
          >
            <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-xl">{step.icon}</span>
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary">{step.title}</p>
              <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{step.description}</p>
              <span className="inline-flex items-center gap-1 text-xs text-primary font-medium mt-1.5 group-hover:gap-1.5 transition-all">
                {step.cta}
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </span>
            </div>
          </Link>
        ))}
      </div>
    </GlassCard>
  );
}
