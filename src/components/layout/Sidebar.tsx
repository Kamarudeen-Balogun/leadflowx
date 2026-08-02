"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

// ── Mobile Bottom Navigation Component ────────────────────────────────────────
const MobileBottomNav = ({ onNavClick }: { onNavClick?: () => void }) => {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-surface-container border-t border-border-subtle flex items-center justify-around sm:hidden safe-area-bottom">
      {navItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavClick}
            data-tour={item.tourId}
            className={`flex flex-col items-center justify-center min-h-[44px] px-2 py-2 transition-colors min-w-0 flex-1 max-w-[20%] touch-manipulation ${
              isActive ? "text-primary-light" : "text-text-secondary"
            }`}
          >
            <span className={`material-symbols-outlined text-xl ${isActive ? "font-variation-fill-1" : ""}`}>
              {item.icon}
            </span>
            <span className="text-[9px] font-medium truncate w-full text-center leading-tight mt-0.5">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Pipeline", href: "/pipeline", icon: "view_kanban", tourId: "nav-pipeline" },
  { label: "Workflows", href: "/workflows", icon: "account_tree", tourId: "nav-workflows" },
  { label: "AI Agents", href: "/agents", icon: "psychology", badge: "ACTIVE", tourId: "nav-agents" },
  { label: "Settings", href: "/settings", icon: "settings", tourId: "nav-settings" },
];

interface SidebarProps {
  onHelpClick?: () => void;
}

export function Sidebar({ onHelpClick }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserName(user.user_metadata?.name || user.email?.split('@')[0] || 'User');
        setUserEmail(user.email || '');
      }
    });

    // Reveal admin-only nav (Analytics) when the platform role is admin.
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { role?: string }) => setIsAdmin(d.role === "admin"))
      .catch(() => {});

    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved === "false") setCollapsed(false);
  }, []);

  // Admin analytics sits just above Settings when the user is an admin.
  const items = isAdmin
    ? [
        ...navItems.slice(0, navItems.length - 1),
        { label: "Analytics", href: "/admin/analytics", icon: "monitoring" },
        navItems[navItems.length - 1],
      ]
    : navItems;

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    document.cookie = 'lfx_session=; path=/; max-age=0';
    // Hard navigation (not router.push/refresh). A soft navigation leaves the
    // App Router's client-side cache — the previous account's rendered leads,
    // activity, and RSC segments — intact, so the NEXT login would briefly show
    // the old account's data until a manual hard refresh. Replacing the whole
    // document tears down all client cache + in-memory state, guaranteeing the
    // next session starts clean. This is the fix for the cross-account leak.
    window.location.href = '/';
  };

  const handleToggle = () => {
    const newState = !collapsed;
    setCollapsed(newState);
    localStorage.setItem("sidebar-collapsed", String(newState));
  };

  const handleNavClick = () => {
    if (!collapsed) {
      setCollapsed(true);
      localStorage.setItem("sidebar-collapsed", "true");
    }
  };

  // ─ Desktop: icon bar sidebar ───────────────────────────────────────────
  return (
    <>
      {/* Mobile bottom nav */}
      <MobileBottomNav onNavClick={handleNavClick} />

      {/* Desktop: collapsed icon bar */}
      <aside className="hidden sm:flex fixed left-0 top-0 bottom-0 bg-surface-container border-r border-border-subtle flex-col z-40" style={{ width: 'var(--spacing-sidebar-icon)' }}>
        {/* Header */}
        <div className="p-4 border-b border-border-subtle flex items-center justify-center">
          <div className="w-9 h-9 flex items-center justify-center">
            <img src="/logo.svg" alt="LeadFlowX" className="w-9 h-9" />
          </div>
        </div>

        {/* Navigation icons */}
        <nav className="flex-1 py-4 px-3 space-y-1">
          {items.map((item, index) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            const isSettings = item.href === "/settings";
            return (
              <div key={item.href} className="relative">
                {/* Add separator line before Settings */}
                {isSettings && (
                  <div className="h-px bg-border-subtle mx-1 my-2" />
                )}
                <Link
                  href={item.href}
                  onClick={handleNavClick}
                  onMouseEnter={() => setHoveredItem(item.href)}
                  onMouseLeave={() => setHoveredItem(null)}
                  data-tour={item.tourId}
                  className={`flex items-center justify-center w-full py-2.5 rounded-lg transition-colors duration-200 group relative ${
                    isActive
                      ? "bg-primary/10 text-primary-light"
                      : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
                  }`}
                >
                  <span className={`material-symbols-outlined text-xl ${isActive ? "font-variation-fill-1" : ""}`}>
                    {item.icon}
                  </span>
                  {item.badge && (
                    <span className="absolute -top-1 -right-1 text-[8px] font-bold px-1 py-0.5 rounded bg-tertiary/20 text-tertiary">
                      {item.badge.charAt(0)}
                    </span>
                  )}
                </Link>
                {/* Tooltip */}
                {hoveredItem === item.href && collapsed && (
                  <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-surface-container-high border border-border-subtle rounded-lg shadow-xl z-50 whitespace-nowrap animate-fade-in">
                    <span className="text-xs font-medium text-text-primary">{item.label}</span>
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-surface-container-high border-l border-t border-border-subtle rotate-45" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Help button */}
          {onHelpClick && (
            <div className="relative">
              <button
                onClick={onHelpClick}
                onMouseEnter={() => setHoveredItem("__help")}
                onMouseLeave={() => setHoveredItem(null)}
                className="flex items-center justify-center w-full py-2.5 rounded-lg transition-colors duration-200 text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
              >
                <span className="material-symbols-outlined text-xl">help</span>
              </button>
              {hoveredItem === "__help" && collapsed && (
                <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-surface-container-high border border-border-subtle rounded-lg shadow-xl z-50 whitespace-nowrap animate-fade-in">
                  <span className="text-xs font-medium text-text-primary">Help & Docs</span>
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-surface-container-high border-l border-t border-border-subtle rotate-45" />
                </div>
              )}
            </div>
          )}
        </nav>

        {/* User profile icon */}
        <div className="p-4 border-t border-border-subtle flex justify-center">
          <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center text-primary text-sm font-bold" title={userName || userEmail || "User"}>
            {userName ? userName.charAt(0).toUpperCase() : 'U'}
          </div>
        </div>

        {/* Expand button */}
        <button
          onClick={handleToggle}
          className="absolute top-5 -right-3 w-6 h-6 rounded-full bg-surface-container-high border border-border-subtle flex items-center justify-center text-text-secondary hover:text-primary hover:border-primary transition-all duration-200 z-50 shadow-lg"
          title="Expand sidebar"
        >
          <span className="material-symbols-outlined text-sm rotate-180">chevron_left</span>
        </button>
      </aside>

      {/* Expanded overlay sidebar (desktop only) */}
      {collapsed === false && (
        <>
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 animate-fade-in hidden sm:block" onClick={handleToggle} />
          <aside className="fixed left-0 top-0 bottom-0 w-sidebar bg-surface-container border-r border-border-subtle flex flex-col z-50 animate-slide-right hidden sm:flex">
            {/* Header */}
            <div className="p-4 border-b border-border-subtle">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 flex items-center justify-center shrink-0">
                  <img src="/logo.svg" alt="LeadFlowX" className="w-9 h-9" />
                </div>
                <span className="text-headline-lg font-bold tracking-tight whitespace-nowrap">LeadFlowX</span>
              </div>
            </div>

            {/* Workspace switcher (only shown when the user has 2+ workspaces) */}
            <WorkspaceSwitcher />

            {/* Navigation */}
            <nav className="flex-1 py-4 px-3 space-y-1">
              {items.map((item, index) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                const isSettings = item.href === "/settings";
                return (
                  <div key={item.href}>
                    {/* Add separator line before Settings */}
                    {isSettings && (
                      <div className="h-px bg-border-subtle mx-3 my-3" />
                    )}
                    <Link
                      href={item.href}
                      onClick={handleNavClick}
                      data-tour={item.tourId}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-semibold uppercase tracking-wider transition-colors duration-200 group relative ${
                        isActive ? "bg-primary/10 text-primary-light" : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
                      }`}
                    >
                      {isActive && (
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-full" />
                      )}
                      <span className={`material-symbols-outlined text-xl ${isActive ? "font-variation-fill-1" : ""}`}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary">{item.badge}</span>
                      )}
                    </Link>
                  </div>
                );
              })}

              {/* Help link */}
              {onHelpClick && (
                <button
                  onClick={onHelpClick}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-semibold uppercase tracking-wider transition-colors duration-200 text-text-secondary hover:bg-surface-container-high hover:text-text-primary w-full"
                >
                  <span className="material-symbols-outlined text-xl">help</span>
                  <span>Help</span>
                </button>
              )}
            </nav>

            {/* User profile */}
            <div className="p-4 border-t border-border-subtle">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                  <span className="text-sm font-bold">{userName ? userName.charAt(0).toUpperCase() : 'U'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{userName || "User"}</p>
                  <p className="text-xs text-text-secondary truncate">{userEmail || ""}</p>
                </div>
              </div>
               <button
                 onClick={handleLogout}
                 className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium text-text-secondary hover:text-error hover:bg-error/10 transition-colors"
               >
                 <span className="material-symbols-outlined text-sm">logout</span>
                 Sign Out
               </button>
            </div>

            {/* Collapse button */}
            <button
              onClick={handleToggle}
              className="absolute top-5 -right-3 w-6 h-6 rounded-full bg-surface-container-high border border-border-subtle flex items-center justify-center text-text-secondary hover:text-primary hover:border-primary transition-all duration-200 z-50 shadow-lg"
              title="Collapse sidebar"
            >
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
          </aside>
        </>
      )}
    </>
  );
}