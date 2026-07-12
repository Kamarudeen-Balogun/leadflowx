"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface TourStep {
  target: string;
  title: string;
  message: string;
  position?: "top" | "bottom" | "left" | "right";
  /** Mobile-specific position override */
  mobilePosition?: "top" | "bottom" | "left" | "right";
  /** Only show on specific routes (e.g., "/workflows") */
  route?: string;
  /** Skip if target not found (for hidden pages) */
  skipIfNotFound?: boolean;
  /** Page-specific tour - only shows when visiting that page for the first time */
  pageSpecific?: boolean;
  /** LocalStorage key for page-specific tours */
  pageKey?: string;
  /** Mobile bottom nav target - positions tooltip above bottom nav */
  isMobileBottomNav?: boolean;
}

// Dashboard tour steps (shown on first login)
const dashboardSteps: TourStep[] = [
  {
    target: "new-lead",
    title: "Add Leads",
    message: "Click here to add a lead manually. You can also connect a webhook to capture leads automatically from Make.com, Zapier, or your website.",
    position: "bottom",
    mobilePosition: "bottom",
  },
  {
    target: "nav-pipeline",
    title: "Pipeline",
    message: "Your leads move through stages here: Inbound → AI Qualifying → High Intent → Ready for Human. Click to see the Kanban board.",
    position: "right",
    mobilePosition: "top",
    isMobileBottomNav: true,
  },
  {
    target: "nav-workflows",
    title: "Workflows",
    message: "Automate your lead processing with custom workflows. Connect to Make.com, Zapier, or Twitter to capture and enrich leads automatically.",
    position: "right",
    mobilePosition: "top",
    isMobileBottomNav: true,
  },
  {
    target: "nav-agents",
    title: "AI Agents",
    message: "Enable agents to automatically enrich, score, and draft outreach for your leads. Each agent processes up to 5 leads per run.",
    position: "right",
    mobilePosition: "top",
    isMobileBottomNav: true,
  },
  {
    target: "nav-settings",
    title: "Settings & Webhook",
    message: "Find your unique webhook URL here to receive leads from external tools. You can also manage your profile and preferences.",
    position: "right",
    mobilePosition: "top",
    isMobileBottomNav: true,
  },
  {
    target: "queue-control",
    title: "Processing Queue",
    message: "This is where leads get processed by AI. Enable Auto-Process for hands-free operation, or click 'Process Now' to run manually.",
    position: "top",
    mobilePosition: "bottom",
  },
];

// Workflow page specific tips (shown when visiting workflows page first time)
const workflowSteps: TourStep[] = [
  {
    target: "workflow-create",
    title: "Create Workflow",
    message: "Set up automated workflows to process leads. Connect to Make.com, Zapier, or Twitter for seamless lead capture.",
    position: "bottom",
    mobilePosition: "top",
    route: "/workflows",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "workflows-tour-seen",
  },
  {
    target: "workflow-templates",
    title: "Workflow Templates",
    message: "Choose from pre-built templates to get started quickly. Templates include Make.com integration, Twitter lead capture, and more.",
    position: "bottom",
    mobilePosition: "top",
    route: "/workflows",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "workflows-tour-seen",
  },
];

// Settings page specific tips (shown when visiting settings page first time)
const settingsSteps: TourStep[] = [
  {
    target: "settings-webhook",
    title: "Webhook URL",
    message: "Copy your unique webhook URL to receive leads from external tools like Make.com, Zapier, or your own website forms.",
    position: "bottom",
    mobilePosition: "top",
    route: "/settings",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "settings-tour-seen",
  },
  {
    target: "settings-email-tab",
    title: "Email Accounts",
    message: "Click the Email tab to add your email accounts for sending outreach and detecting replies. Supports Gmail, Outlook, and custom SMTP.",
    position: "bottom",
    mobilePosition: "top",
    route: "/settings",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "settings-tour-seen",
  },
  {
    target: "settings-email",
    title: "Email Configuration",
    message: "Connect your SMTP account here to enable AI-drafted outreach emails and automatic reply detection via IMAP.",
    position: "bottom",
    mobilePosition: "top",
    route: "/settings",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "settings-tour-seen",
  },
];

// Subscription page specific tips (shown when visiting subscription page first time)
const subscriptionSteps: TourStep[] = [
  {
    target: "subscription-credits",
    title: "Credit Balance",
    message: "Your credit balance is shown here. Credits are used for various actions like enriching leads, sending emails, and AI processing.",
    position: "bottom",
    mobilePosition: "top",
    route: "/settings/subscription",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "subscription-tour-seen",
  },
  {
    target: "subscription-watch-ad",
    title: "Watch Ads for Credits",
    message: "Running low on credits? Watch short video ads to earn free credits and continue using the platform.",
    position: "bottom",
    mobilePosition: "top",
    route: "/settings/subscription",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "subscription-tour-seen",
  },
  {
    target: "subscription-plans",
    title: "Subscription Plans",
    message: "Upgrade to a paid plan for more leads, email accounts, and advanced features. Monthly and yearly options available.",
    position: "top",
    mobilePosition: "top",
    route: "/settings/subscription",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "subscription-tour-seen",
  },
];

// All steps combined
const allSteps: TourStep[] = [
  ...dashboardSteps,
  ...workflowSteps,
  ...settingsSteps,
  ...subscriptionSteps,
];

// Mobile bottom nav height (approximate)
const MOBILE_BOTTOM_NAV_HEIGHT = 64;

export function OnboardingTour() {
  const [showTour, setShowTour] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [currentRoute, setCurrentRoute] = useState("");
  const [skippedSteps, setSkippedSteps] = useState<Set<number>>(new Set());
  const [isPageSpecificTour, setIsPageSpecificTour] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Detect mobile/desktop
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Track current route
  useEffect(() => {
    setCurrentRoute(window.location.pathname);
    
    const handleRouteChange = () => {
      // Use setTimeout to defer state update and avoid useInsertionEffect error
      setTimeout(() => {
        setCurrentRoute(window.location.pathname);
      }, 0);
    };
    
    window.addEventListener("popstate", handleRouteChange);
    
    // Also listen for Next.js route changes
    const originalPushState = history.pushState;
    history.pushState = function(...args) {
      originalPushState.apply(history, args);
      handleRouteChange();
    };
    
    return () => {
      window.removeEventListener("popstate", handleRouteChange);
      history.pushState = originalPushState;
    };
  }, []);

  // Get steps for current page
  const getPageSteps = useCallback((route: string) => {
    // Check for page-specific tours
    if (route.startsWith("/workflows")) {
      const seen = localStorage.getItem("workflows-tour-seen");
      if (!seen) return workflowSteps;
    }
    if (route.startsWith("/settings/subscription")) {
      const seen = localStorage.getItem("subscription-tour-seen");
      if (!seen) return subscriptionSteps;
    }
    if (route.startsWith("/settings")) {
      const seen = localStorage.getItem("settings-tour-seen");
      if (!seen) return settingsSteps;
    }
    return [];
  }, []);

  // Filter steps based on current route
  const getVisibleSteps = useCallback(() => {
    // Check for page-specific tour first
    const pageSteps = getPageSteps(currentRoute);
    if (pageSteps.length > 0) {
      return pageSteps;
    }

    // Otherwise, show dashboard steps (only on dashboard)
    if (currentRoute === "/dashboard" || currentRoute === "/") {
      return dashboardSteps;
    }

    return [];
  }, [currentRoute, getPageSteps]);

  const handleDismiss = (pageKey?: string) => {
    setShowTour(false);
    if (pageKey) {
      localStorage.setItem(pageKey, "true");
    } else {
      localStorage.setItem("leadflowx-tour-seen", "true");
    }
  };

  const handleNext = useCallback(() => {
    const visibleSteps = getVisibleSteps();
    const currentIndex = currentStep;
    if (currentIndex < visibleSteps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      const step = visibleSteps[currentIndex];
      handleDismiss(step?.pageKey);
    }
  }, [currentStep, getVisibleSteps]);

  const findTarget = useCallback(() => {
    const visibleSteps = getVisibleSteps();
    const step = visibleSteps[currentStep];
    if (!step) return;

    const tryFind = (attemptCount = 0) => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        const rect = el.getBoundingClientRect();
        setTargetRect(rect);
      } else if (attemptCount < 10) {
        // Retry with increasing delays
        setTimeout(() => tryFind(attemptCount + 1), 300 + attemptCount * 200);
      } else if (step.skipIfNotFound) {
        // Skip this step if target not found
        setSkippedSteps(prev => new Set(prev).add(currentStep));
        handleNext();
      }
    };
    tryFind();
  }, [currentStep, getVisibleSteps, handleNext]);

  // Check if tour should be shown
  useEffect(() => {
    const checkTour = () => {
      const pageSteps = getPageSteps(currentRoute);
      
      // Page-specific tour
      if (pageSteps.length > 0) {
        setIsPageSpecificTour(true);
        setCurrentStep(0);
        const timer = setTimeout(() => setShowTour(true), 1000);
        return () => clearTimeout(timer);
      }
      
      // Dashboard tour (only on first login)
      if (currentRoute === "/dashboard" || currentRoute === "/") {
        const seen = localStorage.getItem("leadflowx-tour-seen");
        if (!seen) {
          setIsPageSpecificTour(false);
          setCurrentStep(0);
          const timer = setTimeout(() => setShowTour(true), 2000);
          return () => clearTimeout(timer);
        }
      }
      
      setShowTour(false);
    };
    
    checkTour();
  }, [currentRoute, getPageSteps]);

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

  // Scroll target into view if needed
  useEffect(() => {
    if (showTour && targetRect) {
      const visibleSteps = getVisibleSteps();
      const step = visibleSteps[currentStep];
      if (!step) return;

      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Re-get rect after scroll
        setTimeout(() => {
          const newRect = el.getBoundingClientRect();
          setTargetRect(newRect);
        }, 300);
      }
    }
  }, [showTour, currentStep, targetRect, getVisibleSteps]);

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  };

  const visibleSteps = getVisibleSteps();
  const step = visibleSteps[currentStep];
  
  if (!showTour || !targetRect || !step) return null;

  const isLast = currentStep === visibleSteps.length - 1;
  const isFirst = currentStep === 0;

  // Use mobile position if on mobile and mobilePosition is defined
  const effectivePosition = isMobile && step.mobilePosition ? step.mobilePosition : step.position;

  // Calculate tooltip position
  const padding = 12;
  const tooltipWidth = isMobile ? Math.min(280, window.innerWidth - 32) : 320;
  const tooltipHeight = 160;
  let tooltipX = 0;
  let tooltipY = 0;

  // Mobile bottom nav offset - position above the bottom nav
  const mobileBottomOffset = isMobile && step.isMobileBottomNav ? MOBILE_BOTTOM_NAV_HEIGHT + padding : 0;

  switch (effectivePosition) {
    case "top":
      tooltipX = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
      tooltipY = targetRect.top - padding - tooltipHeight;
      break;
    case "bottom":
      tooltipX = targetRect.left + targetRect.width / 2 - tooltipWidth / 2;
      // On mobile, position above bottom nav if it's a bottom nav item
      tooltipY = targetRect.bottom + padding + mobileBottomOffset;
      break;
    case "left":
      tooltipX = targetRect.left - padding - tooltipWidth;
      tooltipY = targetRect.top + targetRect.height / 2 - tooltipHeight / 2;
      break;
    case "right":
    default:
      tooltipX = targetRect.right + padding;
      tooltipY = targetRect.top + targetRect.height / 2 - tooltipHeight / 2;
      break;
  }

  // Clamp tooltip to viewport
  tooltipX = Math.max(16, Math.min(tooltipX, window.innerWidth - tooltipWidth - 16));
  
  // On mobile, ensure tooltip doesn't go below bottom nav
  const maxY = isMobile ? window.innerHeight - tooltipHeight - MOBILE_BOTTOM_NAV_HEIGHT - 16 : window.innerHeight - tooltipHeight - 16;
  tooltipY = Math.max(16, Math.min(tooltipY, maxY));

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
          background: `rgba(0, 0, 0, 0.7)`,
          clipPath: `polygon(
            0 0, 100% 0, 100% 100%, 0 100%, 0 0,
            ${x1}px ${y1}px,
            ${x1}px ${y2}px,
            ${x2}px ${y2}px,
            ${x2}px ${y1}px,
            ${x1}px ${y1}px
          )`,
        }}
        onClick={() => handleDismiss(step.pageKey)}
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

      {/* Arrow pointing to target */}
      <div
        className="fixed z-[71] pointer-events-none"
        style={{
          left: effectivePosition === "right" ? targetRect.right + padding / 2 : 
                 effectivePosition === "left" ? targetRect.left - padding / 2 :
                 targetRect.left + targetRect.width / 2,
          top: effectivePosition === "bottom" ? targetRect.bottom + padding / 2 :
               effectivePosition === "top" ? targetRect.top - padding / 2 :
               targetRect.top + targetRect.height / 2,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div 
          className="w-3 h-3 bg-primary rounded-full animate-ping"
          style={{
            boxShadow: "0 0 10px rgba(59, 130, 246, 0.5)",
          }}
        />
      </div>

      {/* Tooltip */}
      <div
        className="fixed z-[72] bg-surface-container-high border border-border-subtle rounded-xl shadow-2xl p-4 animate-fade-in"
        style={{ 
          left: tooltipX, 
          top: tooltipY,
          width: tooltipWidth,
        }}
      >
        {/* Progress dots */}
        <div className="flex gap-1 mb-3">
          {visibleSteps.map((_, i) => (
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
            Step {currentStep + 1} of {visibleSteps.length}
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
              onClick={isLast ? () => handleDismiss(step.pageKey) : handleNext}
              className="text-xs font-semibold bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              {isLast ? "Got it" : "Next"}
            </button>
          </div>
        </div>

        <button
          onClick={() => handleDismiss(step.pageKey)}
          className="w-full mt-2 py-1.5 text-[10px] text-text-secondary hover:text-text-primary transition-colors border-t border-border-subtle"
        >
          Skip tour
        </button>
      </div>
    </>
  );
}