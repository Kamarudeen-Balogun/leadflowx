"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BusinessTypeSelector } from "@/components/onboarding/BusinessTypeSelector";

type AccountType = "individual" | "organization";

const USE_CASE_OPTIONS = [
  { key: "lead_capture", icon: "contact_page", label: "Lead Capture", desc: "Collect leads via forms, QR codes, and links" },
  { key: "email_outreach", icon: "mail", label: "Email Outreach", desc: "Automated email sequences and follow-ups" },
  { key: "scheduling", icon: "calendar_month", label: "Scheduling", desc: "Meeting booking and calendar management" },
  { key: "crm", icon: "people", label: "Full CRM", desc: "Track leads through your entire pipeline" },
  { key: "analytics", icon: "monitoring", label: "Analytics", desc: "Reports and insights on your funnel" },
];

const TEAM_SIZE_OPTIONS = ["Just me", "2-5", "6-20", "21-50", "50+"];

export default function OnboardingPage() {
  const router = useRouter();
  const [dark, setDark] = useState(true);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Answers
  const [accountType, setAccountType] = useState<AccountType | null>(null);
  const [businessType, setBusinessType] = useState<string | null>(null);
  const [useCases, setUseCases] = useState<string[]>([]);
  const [teamSize, setTeamSize] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const isDark = saved ? saved === "dark" : true;
    setDark(isDark);
    document.documentElement.classList.toggle("light", !isDark);
  }, []);

  // Check if already completed
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/onboarding");
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.completed) {
          router.replace("/dashboard");
        } else if (active && data.profile) {
          // Pre-fill from existing data
          if (data.profile.accountType) setAccountType(data.profile.accountType);
          if (data.profile.businessType && data.profile.businessType !== "general") setBusinessType(data.profile.businessType);
          if (data.profile.useCases) {
            try { setUseCases(JSON.parse(data.profile.useCases)); } catch {}
          }
          if (data.profile.teamSize) setTeamSize(data.profile.teamSize);
        }
      } catch { /* non-blocking */ }
    })();
    return () => { active = false; };
  }, [router]);

  const toggleUseCase = (key: string) => {
    setUseCases((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const totalSteps = accountType === "organization" ? 4 : 3;

  const canProceed = () => {
    switch (step) {
      case 0: return !!accountType;
      case 1: return !!businessType;
      case 2: return useCases.length > 0;
      case 3: return !!teamSize;
      default: return false;
    }
  };

  const handleNext = async () => {
    if (step < totalSteps - 1) {
      // Skip team size step for individuals
      if (step === 2 && accountType === "individual") {
        await handleFinish();
        return;
      }
      setStep(step + 1);
      return;
    }
    await handleFinish();
  };

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType,
          businessType,
          useCases,
          teamSize: accountType === "individual" ? "Just me" : teamSize,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save");
      }
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      {/* Top bar */}
      <div className="flex justify-between items-center pt-4 sm:px-4">
        <img src="/logo.svg" alt="LeadFlowX" className="w-8 h-8" />
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push("/dashboard")}
            className="text-sm text-text-secondary hover:text-text-primary transition-colors px-3 py-2"
          >
            Skip for now
          </button>
          <button
            onClick={() => {
              const next = !dark;
              setDark(next);
              localStorage.setItem("theme", next ? "dark" : "light");
              document.documentElement.classList.toggle("light", !next);
            }}
            className="p-2 rounded-lg hover:bg-surface-container-high transition-colors text-text-secondary"
            title="Toggle theme"
          >
            <span className="material-symbols-outlined text-lg">
              {dark ? "light_mode" : "dark_mode"}
            </span>
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full max-w-2xl mx-auto mt-6">
        <div className="flex gap-2">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all ${
                i <= step ? "bg-primary" : "bg-border-subtle"
              }`}
            />
          ))}
        </div>
        <p className="text-xs text-text-secondary mt-2 text-center">
          Step {step + 1} of {totalSteps}
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-2xl">
          {/* Step 0: Account Type */}
          {step === 0 && (
            <>
              <div className="text-center mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">
                  How will you use LeadFlowX?
                </h1>
                <p className="text-sm text-text-secondary">
                  This helps us tailor your experience and pricing.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {([
                  {
                    key: "individual" as AccountType,
                    icon: "person",
                    title: "Individual",
                    desc: "Solo entrepreneur or freelancer. Simpler tools, lower price.",
                  },
                  {
                    key: "organization" as AccountType,
                    icon: "groups",
                    title: "Organization",
                    desc: "Team-based business. Invites, roles, and shared pipelines.",
                  },
                ]).map((opt) => {
                  const sel = accountType === opt.key;
                  return (
                    <button
                      key={opt.key}
                      onClick={() => setAccountType(opt.key)}
                      aria-pressed={sel}
                      className={`flex flex-col items-center gap-3 p-6 rounded-xl border text-center transition-all min-h-[44px] ${
                        sel
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border-subtle bg-surface-container hover:bg-surface-container-high hover:border-border"
                      }`}
                    >
                      <span
                        className={`w-14 h-14 rounded-full flex items-center justify-center ${
                          sel ? "bg-primary/20 text-primary" : "bg-surface-container-high text-text-secondary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-3xl">{opt.icon}</span>
                      </span>
                      <span className="text-base font-semibold text-text-primary">{opt.title}</span>
                      <span className="text-sm text-text-secondary">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 1: Business Type */}
          {step === 1 && (
            <>
              <div className="text-center mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">
                  What kind of business do you run?
                </h1>
                <p className="text-sm text-text-secondary">
                  We&apos;ll tailor your workflow templates and lead-capture tools to match.
                </p>
              </div>
              <BusinessTypeSelector value={businessType} onChange={setBusinessType} />
            </>
          )}

          {/* Step 2: Use Cases */}
          {step === 2 && (
            <>
              <div className="text-center mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">
                  What do you want to accomplish?
                </h1>
                <p className="text-sm text-text-secondary">
                  Select all that apply. You can change this later.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {USE_CASE_OPTIONS.map((uc) => {
                  const sel = useCases.includes(uc.key);
                  return (
                    <button
                      key={uc.key}
                      onClick={() => toggleUseCase(uc.key)}
                      aria-pressed={sel}
                      className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all min-h-[44px] ${
                        sel
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border-subtle bg-surface-container hover:bg-surface-container-high hover:border-border"
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          sel ? "bg-primary/20 text-primary" : "bg-surface-container-high text-text-secondary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-xl">{uc.icon}</span>
                      </span>
                      <div>
                        <span className="text-sm font-medium text-text-primary block">{uc.label}</span>
                        <span className="text-xs text-text-secondary">{uc.desc}</span>
                      </div>
                      {sel && (
                        <span className="material-symbols-outlined text-primary ml-auto text-lg">check_circle</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 3: Team Size (org only) */}
          {step === 3 && accountType === "organization" && (
            <>
              <div className="text-center mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">
                  How big is your team?
                </h1>
                <p className="text-sm text-text-secondary">
                  This helps us set the right defaults for your plan.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {TEAM_SIZE_OPTIONS.map((size) => {
                  const sel = teamSize === size;
                  return (
                    <button
                      key={size}
                      onClick={() => setTeamSize(size)}
                      aria-pressed={sel}
                      className={`flex items-center justify-center p-4 rounded-xl border transition-all min-h-[44px] text-sm font-medium ${
                        sel
                          ? "border-primary bg-primary/10 ring-1 ring-primary text-primary"
                          : "border-border-subtle bg-surface-container hover:bg-surface-container-high hover:border-border text-text-primary"
                      }`}
                    >
                      {size === "Just me" ? "Just me" : `${size} people`}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {error && (
            <p className="text-sm text-error text-center mt-4">{error}</p>
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-8">
            {step > 0 && (
              <button
                onClick={handleBack}
                className="flex-1 py-3 rounded-lg border border-border-subtle text-text-primary font-semibold hover:bg-surface-container transition-all min-h-[44px]"
              >
                Back
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={!canProceed() || saving}
              className="flex-1 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
            >
              {saving ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                  Saving...
                </>
              ) : step === totalSteps - 1 || (step === 2 && accountType === "individual") ? (
                <>
                  Get Started
                  <span className="material-symbols-outlined text-base">rocket_launch</span>
                </>
              ) : (
                <>
                  Continue
                  <span className="material-symbols-outlined text-base">arrow_forward</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
