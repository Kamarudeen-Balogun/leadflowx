"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface TourStep {
  target: string;
  title: string;
  message: string;
  position?: "top" | "bottom" | "left" | "right";
}

const steps: TourStep[] = [
  {
    target: "new-lead",
    title: "Add Leads",
    message: "Click here to add a lead manually. You can also connect a webhook to capture leads automatically from Make.com, Zapier, or your website.",
    position: "bottom",
  },
  {
    target: "nav-pipeline",
    title: "Pipeline",
    message: "Your leads move through stages here: Inbound → AI Qualifying → High Intent → Ready for Human. Click to see the Kanban board.",
    position: "right",
  },
  {
    target: "nav-agents",
    title: "AI Agents",
    message: "Enable agents to automatically enrich, score, and draft outreach for your leads. Each agent processes up to 5 leads per run.",
    position: "right",
  },
  {
    target: "nav-email",
    title: "Email Setup",
    message: "Connect your SMTP account here to enable AI-drafted outreach emails and automatic reply detection via IMAP.",
    position: "right",
  },
  {
    target: "nav-settings",
    title: "Settings & Webhook",
    message: "Find your unique webhook URL here to receive leads from external tools. You can also manage your profile and preferences.",
    position: "right",
  },
  {
    target: "queue-control",
    title: "Processing Queue",
    message: "This is where leads get processed by AI. Enable Auto-Process for hands-free operation, or click 'Process Now' to run manually.",
    position: "top",
  },
];

export function OnboardingTour() {
  const [showTour, setShowTour] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const findTarget = useCallback(() => {
    const step = steps[currentStep];
    if (!step) return;

    // Wait for DOM to be ready
    const tryFind = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        const rect = el.getBoundingClientRect();
        setTargetRect(rect);
      } else {
        // Retry after a short delay (element might not be rendered yet)
        setTimeout(tryFind, 300);
      }
    };
    tryFind();
  }, [currentStep]);

  useEffect(() => {
    const seen = localStorage.getItem("leadflowx-tour-seen");
    if (!seen) {
      const timer = setTimeout(() => setShowTour(true), 2000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (showTour) {
      findTarget();
    }
  }, [showTour, currentStep, findTarget]);

  // Recalculate on resize
  useEffect(() => {
    const handleResize = () => findTarget();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [findTarget]);

  const handleDismiss = () => {
    setShowTour(false);
    localStorage.setItem("leadflowx-tour-seen", "true");
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleDismiss();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  };

  if (!showTour || !targetRect) return null;

  const step = steps[currentStep];
  const isLast = currentStep === steps.length - 1;
  const isFirst = currentStep === 0;

  // Calculate tooltip position
  const padding = 12;
  const tooltipWidth = 300;
  let tooltipX = 0;
  let tooltipY = 0;

  switch (step.position) {
    case "top":
      tooltipX = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
      tooltipY = targetRect.top - padding - 120;
      break;
    case "bottom":
      tooltipX = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
      tooltipY = targetRect.bottom + padding;
      break;
    case "left":
      tooltipX = targetRect.left - padding - tooltipWidth;
      tooltipY = targetRect.top + targetRect.height / 2 - 50;
      break;
    case "right":
    default:
      tooltipX = targetRect.right + padding;
      tooltipY = targetRect.top + targetRect.height / 2 - 50;
      break;
  }

  // Clamp tooltip to viewport
  tooltipX = Math.max(16, Math.min(tooltipX, window.innerWidth - tooltipWidth - 16));
  tooltipY = Math.max(16, Math.min(tooltipY, window.innerHeight - 160));

  // Spotlight cutout with extra padding
  const spotPadding = 8;
  const x1 = targetRect.left - spotPadding;
  const y1 = targetRect.top - spotPadding;
  const x2 = targetRect.right + spotPadding;
  const y2 = targetRect.bottom + spotPadding;

  return (
    <>
      {/* Dark overlay with spotlight cutout */}
      <div
        ref={overlayRef}
        className="fixed inset-0 z-[70]"
        style={{
          background: `rgba(0, 0, 0, 0.6)`,
          clipPath: `polygon(
            0 0, 100% 0, 100% 100%, 0 100%, 0 0,
            ${x1}px ${y1}px,
            ${x1}px ${y2}px,
            ${x2}px ${y2}px,
            ${x2}px ${y1}px,
            ${x1}px ${y1}px
          )`,
        }}
        onClick={handleDismiss}
      />

      {/* Spotlight border */}
      <div
        className="fixed z-[71] rounded-lg border-2 border-primary pointer-events-none animate-pulse"
        style={{
          left: x1,
          top: y1,
          width: x2 - x1,
          height: y2 - y1,
        }}
      />

      {/* Tooltip */}
      <div
        className="fixed z-[72] w-[300px] bg-surface-container-high border border-border-subtle rounded-xl shadow-2xl p-4 animate-fade-in"
        style={{ left: tooltipX, top: tooltipY }}
      >
        {/* Progress dots */}
        <div className="flex gap-1 mb-3">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= currentStep ? "bg-primary" : "bg-border-subtle"
              }`}
            />
          ))}
        </div>

        <h3 className="text-sm font-semibold mb-1">{step.title}</h3>
        <p className="text-xs text-text-secondary leading-relaxed mb-3">{step.message}</p>

        <div className="flex items-center justify-between">
          <span className="text-[10px] text-text-secondary">
            Step {currentStep + 1} of {steps.length}
          </span>
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                onClick={handlePrev}
                className="text-xs text-text-secondary hover:text-text-primary px-2 py-1 rounded transition-colors"
              >
                Back
              </button>
            )}
            <button
              onClick={isLast ? handleDismiss : handleNext}
              className="text-xs font-semibold bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              {isLast ? "Got it" : "Next"}
            </button>
          </div>
        </div>

        <button
          onClick={handleDismiss}
          className="w-full mt-2 py-1.5 text-[10px] text-text-secondary hover:text-text-primary transition-colors border-t border-border-subtle"
        >
          Skip tour
        </button>
      </div>
    </>
  );
}
