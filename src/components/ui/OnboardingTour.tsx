"use client";

import { useState, useEffect, useRef, useCallback } from "react";

// ── Types ────────────────────────────────────────────────────────────────────

interface TourStep {
  target: string;
  title: string;
  message: string;
  /** Desktop position - relative to sidebar on left */
  desktopPosition?: "top" | "bottom" | "left" | "right";
  /** Mobile position - relative to bottom nav */
  mobilePosition?: "top" | "bottom" | "left" | "right";
  /** Only show on specific routes */
  route?: string;
  /** Skip if target not found */
  skipIfNotFound?: boolean;
  /** Page-specific tour */
  pageSpecific?: boolean;
  /** LocalStorage key for page-specific tours */
  pageKey?: string;
  /** Is this a navigation item? (affects positioning) */
  isNavItem?: boolean;
}

// ── Constants ────────────────────────────────────────────────────────────────

const SIDEBAR_WIDTH = 64; // Desktop sidebar icon bar width
const MOBILE_BOTTOM_NAV_HEIGHT = 64; // Mobile bottom nav height
const TOOLTIP_PADDING = 16;
const SPOTLIGHT_PADDING = 8;

// ── Tour Steps Configuration ──────────────────────────────────────────────────

// Dashboard tour steps (shown on first login)
const dashboardSteps: TourStep[] = [
  {
    target: "new-lead",
    title: "Add Leads",
    message: "Click here to add a lead manually. You can also connect a webhook to capture leads automatically from Make.com, Zapier, or your website.",
    desktopPosition: "bottom",
    mobilePosition: "bottom",
  },
  {
    target: "nav-pipeline",
    title: "Pipeline",
    message: "Your leads move through stages here: Inbound → AI Qualifying → High Intent → Ready for Human. Click to see the Kanban board.",
    desktopPosition: "right",
    mobilePosition: "top",
    isNavItem: true,
  },
  {
    target: "nav-workflows",
    title: "Workflows",
    message: "Automate your lead processing with custom workflows. Connect to Make.com, Zapier, or Twitter to capture and enrich leads automatically.",
    desktopPosition: "right",
    mobilePosition: "top",
    isNavItem: true,
  },
  {
    target: "nav-agents",
    title: "AI Agents",
    message: "Enable agents to automatically enrich, score, and draft outreach for your leads. Each agent processes up to 5 leads per run.",
    desktopPosition: "right",
    mobilePosition: "top",
    isNavItem: true,
  },
  {
    target: "nav-settings",
    title: "Settings & Webhook",
    message: "Find your unique webhook URL here to receive leads from external tools. You can also manage your profile and preferences.",
    desktopPosition: "right",
    mobilePosition: "top",
    isNavItem: true,
  },
];

// Agents page specific tips
const agentsSteps: TourStep[] = [
  {
    target: "queue-control",
    title: "Processing Queue",
    message: "This is where leads get processed by AI. Enable Auto-Process for hands-free operation, or click 'Process Now' to run manually.",
    desktopPosition: "top",
    mobilePosition: "top",
    route: "/agents",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "agents-tour-seen",
  },
];

// Workflow page specific tips
const workflowSteps: TourStep[] = [
  {
    target: "workflow-create",
    title: "Create Workflow",
    message: "Set up automated workflows to process leads. Connect to Make.com, Zapier, or Twitter for seamless lead capture.",
    desktopPosition: "bottom",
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
    desktopPosition: "bottom",
    mobilePosition: "top",
    route: "/workflows",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "workflows-tour-seen",
  },
];

// Settings page specific tips
const settingsSteps: TourStep[] = [
  {
    target: "settings-webhook",
    title: "Webhook URL",
    message: "Copy your unique webhook URL to receive leads from external tools like Make.com, Zapier, or your own website forms.",
    desktopPosition: "bottom",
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
    desktopPosition: "bottom",
    mobilePosition: "top",
    route: "/settings",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "settings-tour-seen",
  },
];

// Subscription page specific tips
const subscriptionSteps: TourStep[] = [
  {
    target: "subscription-credits",
    title: "Credit Balance",
    message: "Your credit balance is shown here. Credits are used for various actions like enriching leads, sending emails, and AI processing.",
    desktopPosition: "bottom",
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
    desktopPosition: "bottom",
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
    desktopPosition: "top",
    mobilePosition: "top",
    route: "/settings/subscription",
    skipIfNotFound: true,
    pageSpecific: true,
    pageKey: "subscription-tour-seen",
  },
];

// ── Helper Functions ──────────────────────────────────────────────────────────

function getStepsForRoute(route: string): TourStep[] {
  // Page-specific tours
  if (route.startsWith("/agents")) {
    const seen = localStorage.getItem("agents-tour-seen");
    if (!seen) return agentsSteps;
  }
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
  
  // Dashboard tour (only on first login)
  if (route === "/dashboard" || route === "/") {
    const seen = localStorage.getItem("leadflowx-tour-seen");
    if (!seen) return dashboardSteps;
  }
  
  return [];
}

// ── Main Component ────────────────────────────────────────────────────────────

export function OnboardingTour() {
  const [showTour, setShowTour] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [currentRoute, setCurrentRoute] = useState("");
  const [visibleSteps, setVisibleSteps] = useState<TourStep[]>([]);
  const [skippedSteps, setSkippedSteps] = useState<Set<number>>(new Set());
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
      setTimeout(() => {
        setCurrentRoute(window.location.pathname);
      }, 0);
    };
    
    window.addEventListener("popstate", handleRouteChange);
    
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

  // Get visible steps for current route
  useEffect(() => {
    const steps = getStepsForRoute(currentRoute);
    setVisibleSteps(steps);
    setCurrentStep(0);
    setSkippedSteps(new Set());
  }, [currentRoute]);

  // Check if tour should be shown
  useEffect(() => {
    if (visibleSteps.length === 0) {
      setShowTour(false);
      return;
    }

    // Delay to allow page to render
    const timer = setTimeout(() => {
      setShowTour(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [visibleSteps]);

  // Dismiss handler - defined before use
  const handleDismiss = useCallback((pageKey?: string) => {
    setShowTour(false);
    setTargetRect(null);
    if (pageKey) {
      localStorage.setItem(pageKey, "true");
    } else {
      localStorage.setItem("leadflowx-tour-seen", "true");
    }
  }, []);

  // Find target element
  const findTarget = useCallback(() => {
    const step = visibleSteps[currentStep];
    if (!step) return;

    const tryFind = (attemptCount = 0) => {
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        const rect = el.getBoundingClientRect();
        setTargetRect(rect);
      } else if (attemptCount < 10) {
        setTimeout(() => tryFind(attemptCount + 1), 300 + attemptCount * 200);
      } else if (step.skipIfNotFound) {
        // Skip this step
        setSkippedSteps(prev => new Set(prev).add(currentStep));
        // Move to next step
        const nextIndex = currentStep + 1;
        if (nextIndex < visibleSteps.length) {
          setCurrentStep(nextIndex);
        } else {
          handleDismiss(step.pageKey);
        }
      }
    };
    tryFind();
  }, [currentStep, visibleSteps, handleDismiss]);

  // Find target when step changes
  useEffect(() => {
    if (showTour) {
      findTarget();
    }
  }, [showTour, currentStep, findTarget]);

  // Recalculate on resize
  useEffect(() => {
    const handleResize = () => {
      if (showTour) findTarget();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [showTour, findTarget]);

  // Scroll target into view
  useEffect(() => {
    if (showTour && targetRect) {
      const step = visibleSteps[currentStep];
      if (!step) return;

      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
          const newRect = el.getBoundingClientRect();
          setTargetRect(newRect);
        }, 300);
      }
    }
  }, [showTour, currentStep, targetRect, visibleSteps]);

  const handleNext = useCallback(() => {
    // Skip already skipped steps
    let nextIndex = currentStep + 1;
    while (nextIndex < visibleSteps.length && skippedSteps.has(nextIndex)) {
      nextIndex++;
    }
    
    if (nextIndex < visibleSteps.length) {
      setCurrentStep(nextIndex);
    } else {
      const step = visibleSteps[currentStep];
      handleDismiss(step?.pageKey);
    }
  }, [currentStep, visibleSteps, skippedSteps, handleDismiss]);

  const handlePrev = () => {
    let prevIndex = currentStep - 1;
    while (prevIndex >= 0 && skippedSteps.has(prevIndex)) {
      prevIndex--;
    }
    if (prevIndex >= 0) {
      setCurrentStep(prevIndex);
    }
  };

  // Calculate tooltip position based on device type
  const calculateTooltipPosition = useCallback((step: TourStep, rect: DOMRect) => {
    const tooltipWidth = isMobile ? Math.min(280, window.innerWidth - 32) : 320;
    const tooltipHeight = 180; // Approximate height
    
    // Get effective position based on device
    const position = isMobile 
      ? (step.mobilePosition || step.desktopPosition || "bottom")
      : (step.desktopPosition || "right");
    
    let x = 0;
    let y = 0;

    if (isMobile) {
      // ── MOBILE: Bottom nav is at the bottom ────────────────────────────────
      switch (position) {
        case "top":
          // Tooltip above the target
          x = rect.left + rect.width / 2 - tooltipWidth / 2;
          y = rect.top - TOOLTIP_PADDING - tooltipHeight;
          break;
        case "bottom":
          // Tooltip below the target, but above bottom nav
          if (step.isNavItem) {
            // Nav items are in bottom nav - show tooltip above
            x = rect.left + rect.width / 2 - tooltipWidth / 2;
            y = rect.top - TOOLTIP_PADDING - tooltipHeight;
          } else {
            // Regular element - show below
            x = rect.left + rect.width / 2 - tooltipWidth / 2;
            y = rect.bottom + TOOLTIP_PADDING;
          }
          break;
        case "left":
          x = rect.left - TOOLTIP_PADDING - tooltipWidth;
          y = rect.top + rect.height / 2 - tooltipHeight / 2;
          break;
        case "right":
        default:
          x = rect.right + TOOLTIP_PADDING;
          y = rect.top + rect.height / 2 - tooltipHeight / 2;
          break;
      }
      
      // Clamp to viewport (accounting for bottom nav)
      x = Math.max(16, Math.min(x, window.innerWidth - tooltipWidth - 16));
      y = Math.max(16, Math.min(y, window.innerHeight - tooltipHeight - MOBILE_BOTTOM_NAV_HEIGHT - 16));
      
    } else {
      // ── DESKTOP: Sidebar is on the left ────────────────────────────────────
      switch (position) {
        case "top":
          x = rect.left + rect.width / 2 - tooltipWidth / 2;
          y = rect.top - TOOLTIP_PADDING - tooltipHeight;
          break;
        case "bottom":
          x = rect.left + rect.width / 2 - tooltipWidth / 2;
          y = rect.bottom + TOOLTIP_PADDING;
          break;
        case "left":
          // Show to the left of the target (but sidebar is on left, so this is rare)
          x = rect.left - TOOLTIP_PADDING - tooltipWidth;
          y = rect.top + rect.height / 2 - tooltipHeight / 2;
          break;
        case "right":
        default:
          if (step.isNavItem) {
            // Nav items are in sidebar on the left - show tooltip to the right
            x = rect.right + TOOLTIP_PADDING;
            y = rect.top + rect.height / 2 - tooltipHeight / 2;
          } else {
            x = rect.right + TOOLTIP_PADDING;
            y = rect.top + rect.height / 2 - tooltipHeight / 2;
          }
          break;
      }
      
      // Clamp to viewport
      x = Math.max(16, Math.min(x, window.innerWidth - tooltipWidth - 16));
      y = Math.max(16, Math.min(y, window.innerHeight - tooltipHeight - 16));
    }

    return { x, y, width: tooltipWidth };
  }, [isMobile]);

  // Calculate arrow position
  const calculateArrowPosition = useCallback((step: TourStep, rect: DOMRect) => {
    const position = isMobile 
      ? (step.mobilePosition || step.desktopPosition || "bottom")
      : (step.desktopPosition || "right");

    let x = 0;
    let y = 0;

    switch (position) {
      case "top":
        x = rect.left + rect.width / 2;
        y = rect.top - TOOLTIP_PADDING / 2;
        break;
      case "bottom":
        if (isMobile && step.isNavItem) {
          // Arrow points up to the bottom nav item
          x = rect.left + rect.width / 2;
          y = rect.top - TOOLTIP_PADDING / 2;
        } else {
          x = rect.left + rect.width / 2;
          y = rect.bottom + TOOLTIP_PADDING / 2;
        }
        break;
      case "left":
        x = rect.left - TOOLTIP_PADDING / 2;
        y = rect.top + rect.height / 2;
        break;
      case "right":
      default:
        x = rect.right + TOOLTIP_PADDING / 2;
        y = rect.top + rect.height / 2;
        break;
    }

    return { x, y };
  }, [isMobile]);

  // ── Render ──────────────────────────────────────────────────────────────────

  const step = visibleSteps[currentStep];
  
  // Don't render if tour is not active or no target
  if (!showTour || !targetRect || !step) return null;

  const isFirst = currentStep === 0;
  const isLast = currentStep === visibleSteps.length - 1;
  const tooltipPos = calculateTooltipPosition(step, targetRect);
  const arrowPos = calculateArrowPosition(step, targetRect);

  // Spotlight cutout coordinates
  const x1 = targetRect.left - SPOTLIGHT_PADDING;
  const y1 = targetRect.top - SPOTLIGHT_PADDING;
  const x2 = targetRect.right + SPOTLIGHT_PADDING;
  const y2 = targetRect.bottom + SPOTLIGHT_PADDING;

  return (
    <>
      {/* Dark overlay with spotlight cutout */}
      <div
        ref={overlayRef}
        className="fixed inset-0 z-[70]"
        style={{
          background: `rgba(0, 0, 0, 0.75)`,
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
          boxShadow: "0 0 20px rgba(59, 130, 246, 0.5), inset 0 0 20px rgba(59, 130, 246, 0.1)",
        }}
      />

      {/* Arrow indicator */}
      <div
        className="fixed z-[71] pointer-events-none"
        style={{
          left: arrowPos.x,
          top: arrowPos.y,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div 
          className="w-4 h-4 bg-primary rounded-full animate-ping"
          style={{
            boxShadow: "0 0 15px rgba(59, 130, 246, 0.6)",
          }}
        />
        <div 
          className="absolute inset-0 w-4 h-4 bg-white rounded-full"
          style={{
            transform: "scale(0.5)",
          }}
        />
      </div>

      {/* Tooltip */}
      <div
        className="fixed z-[72] bg-surface-container-high border border-border-subtle rounded-xl shadow-2xl p-4 animate-fade-in"
        style={{ 
          left: tooltipPos.x, 
          top: tooltipPos.y,
          width: tooltipPos.width,
          maxWidth: isMobile ? "calc(100vw - 32px)" : undefined,
        }}
      >
        {/* Progress dots */}
        <div className="flex gap-1 mb-3">
          {visibleSteps.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i === currentStep ? "bg-primary" :
                i < currentStep ? "bg-primary/50" : 
                skippedSteps.has(i) ? "bg-border-subtle/30" : "bg-border-subtle"
              }`}
            />
          ))}
        </div>

        <h3 className="text-sm font-semibold mb-1">{step.title}</h3>
        <p className="text-xs text-text-secondary leading-relaxed mb-4">{step.message}</p>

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
              className="text-xs font-semibold bg-primary text-white px-4 py-1.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              {isLast ? "Got it" : "Next"}
            </button>
          </div>
        </div>

        <button
          onClick={() => handleDismiss(step.pageKey)}
          className="w-full mt-3 py-1.5 text-[10px] text-text-secondary hover:text-text-primary transition-colors border-t border-border-subtle"
        >
          Skip tour
        </button>
      </div>
    </>
  );
}