"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { docsNav } from "@/lib/docs-nav";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentSlug = pathname.split("/").pop() || "getting-started";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-surface-container/80 backdrop-blur-md border-b border-border-subtle">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <img src="/logo.svg" alt="LeadFlowX" className="w-7 h-7" />
              <span className="font-bold text-headline-sm tracking-tight">LeadFlowX</span>
            </Link>
            <span className="text-text-secondary text-xs font-semibold uppercase tracking-wider hidden sm:inline">Docs</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-xs text-text-secondary hover:text-primary transition-colors hidden sm:inline">
              App Dashboard
            </Link>
            <button
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="sm:hidden text-text-secondary hover:text-text-primary"
            >
              <span className="material-symbols-outlined">{mobileNavOpen ? "close" : "menu"}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto flex">
         {/* Sidebar nav */}
         <aside className={`${mobileNavOpen ? "fixed inset-0 z-30 bg-surface-container/95 backdrop-blur-xl pt-14 px-4 overflow-y-auto" : "hidden"} sm:sticky sm:top-14 sm:block sm:w-64 shrink-0 sm:h-[calc(100vh-3.5rem)] sm:overflow-y-auto border-r border-border-subtle p-4`}>
          <nav className="space-y-6">
            {docsNav.map((group) => (
              <div key={group.category}>
                <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary mb-2 px-2">
                  {group.category}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = currentSlug === item.slug;
                    return (
                      <Link
                        key={item.slug}
                        href={`/docs/${item.slug}`}
                        onClick={() => setMobileNavOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? "bg-primary/10 text-primary-light font-semibold"
                            : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
                        }`}
                      >
                        <span className={`material-symbols-outlined text-base ${isActive ? "font-variation-fill-1" : ""}`}>
                          {item.icon}
                        </span>
                        {item.title}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-8 max-w-3xl">
          {children}
        </main>
      </div>
    </div>
  );
}
