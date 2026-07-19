"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BusinessTypeSelector } from "@/components/onboarding/BusinessTypeSelector";

export default function BusinessTypeOnboardingPage() {
  const router = useRouter();
  const [dark, setDark] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const isDark = saved ? saved === "dark" : true;
    setDark(isDark);
    document.documentElement.classList.toggle("light", !isDark);
  }, []);

  // If a profile already exists, don't force the user through onboarding again.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/onboarding/business-type");
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.profile?.businessType) {
          setSelected(data.profile.businessType);
        }
      } catch {
        /* non-blocking */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleContinue = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding/business-type", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessType: selected }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save");
      }
      // Land on Workflows with the matching template category pre-selected.
      router.push(`/workflows?category=${encodeURIComponent(selected)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      {/* Top bar: theme toggle + skip */}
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

      <div className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-2xl">
          <div className="text-center mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">
              What kind of business do you run?
            </h1>
            <p className="text-sm text-text-secondary">
              We&apos;ll tailor your workflow templates and lead-capture tools to match.
            </p>
          </div>

          <BusinessTypeSelector value={selected} onChange={setSelected} />

          {error && (
            <p className="text-sm text-error text-center mt-4">{error}</p>
          )}

          <button
            onClick={handleContinue}
            disabled={!selected || saving}
            className="w-full mt-8 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px]"
          >
            {saving ? (
              <>
                <span className="material-symbols-outlined text-base animate-spin">
                  progress_activity
                </span>
                Saving...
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
  );
}
