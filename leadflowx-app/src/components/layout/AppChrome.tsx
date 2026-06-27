"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";

// Pages that should NOT show app chrome (sidebar, topnav, bottom nav)
const CHROMELESS_PATHS = [
  '/',
  '/auth/login',
  '/auth/signup',
  '/auth/verify',
];

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isChromeless = CHROMELESS_PATHS.some(p =>
    pathname === p || pathname.startsWith(p + '/')
  );

  if (isChromeless) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col sm:pl-sidebar-icon pb-16 sm:pb-0">
        <TopNav />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
