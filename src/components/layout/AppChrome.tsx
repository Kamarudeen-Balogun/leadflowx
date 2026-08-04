"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";
import { HelpPanel } from "@/components/ui/HelpPanel";
import { OnboardingTour } from "@/components/ui/OnboardingTour";
import { UsageTracker } from "@/components/UsageTracker";

// Pages that should NOT show app chrome (sidebar, topnav, bottom nav)
const CHROMELESS_PATHS = [
  '/',
  '/auth',
  '/privacy',
  '/terms',
  '/cookies',
  '/docs',
  '/how-it-works',
  '/about',
  '/c',
  '/f',
  '/book',
  '/onboarding',
  '/chat',
];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const isChromeless = CHROMELESS_PATHS.some(p =>
    pathname === p || pathname.startsWith(p + '/')
  );

  if (isChromeless) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar onHelpClick={() => setHelpOpen(true)} />
      <div className="flex-1 flex flex-col sm:pl-sidebar-icon pb-16 sm:pb-0 min-w-0">
        <TopNav />
        <main className="flex-1 p-2 sm:p-6 lg:p-8 overflow-x-hidden">
          {children}
        </main>
      </div>
      <HelpPanel isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      <OnboardingTour />
      <UsageTracker />
    </div>
  );
}
