"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { NAV_GROUPS, QUICK_LINKS, type NavLink, type NavGroup } from "@/lib/nav-model";

// ── Shared grouped navigation list ───────────────────────────────────────────
// Rendered in BOTH the desktop expanded panel and the mobile "More" drawer, so
// the grouped nav (Workspace / Settings / Account) is identical on every screen.
function GroupedNav({
  pathname,
  isAdmin,
  isOrg,
  onHelpClick,
  onNavigate,
  onSignOut,
}: {
  pathname: string;
  isAdmin: boolean;
  isOrg: boolean;
  onHelpClick?: () => void;
  onNavigate: () => void;
  onSignOut: () => void;
}) {
  const visible = (item: NavLink) =>
    (!item.adminOnly || isAdmin) && (!item.orgOnly || isOrg);

  const runAction = (item: NavLink) => {
    if (item.action === "help") onHelpClick?.();
    else if (item.action === "signout") onSignOut();
    onNavigate();
  };

  return (
    <nav className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
      {NAV_GROUPS.map((group: NavGroup) => {
        const groupItems = group.items.filter(visible);
        if (groupItems.length === 0) return null;
        return (
          <div key={group.title} className="space-y-0.5">
            {/* Group demarcation: tiny uppercase label + a fading gradient rule. */}
            <div className="flex items-center gap-2 px-3 pb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-text-secondary/70 whitespace-nowrap">
                {group.title}
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-border-subtle/80 to-transparent" />
            </div>
            {groupItems.map((item) => {
              // Action items (Help / Sign out) render as buttons.
              if (item.action) {
                if (item.action === "help" && !onHelpClick) return null;
                return (
                  <button
                    key={item.label}
                    onClick={() => runAction(item)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 w-full ${
                      item.action === "signout"
                        ? "text-text-secondary hover:bg-error/10 hover:text-error"
                        : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              }

              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href!}
                  onClick={onNavigate}
                  data-tour={item.tourId}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 group relative ${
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
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

// ── Mobile Bottom Navigation ─────────────────────────────────────────────────
// 4 quick workspace items (links) + a "More" button that opens the grouped nav
// drawer. "More" is NOT a link to /settings — it reveals every buried page.
const MobileBottomNav = ({
  onNavClick,
  onMoreClick,
  moreActive,
}: {
  onNavClick?: () => void;
  onMoreClick: () => void;
  moreActive: boolean;
}) => {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-surface-container border-t border-border-subtle flex items-center justify-around sm:hidden safe-area-bottom">
      {QUICK_LINKS.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href!}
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

      {/* More — opens the grouped nav drawer */}
      <button
        onClick={onMoreClick}
        data-tour="nav-settings"
        aria-label="More"
        className={`flex flex-col items-center justify-center min-h-[44px] px-2 py-2 transition-colors min-w-0 flex-1 max-w-[20%] touch-manipulation ${
          moreActive ? "text-primary-light" : "text-text-secondary"
        }`}
      >
        <span className={`material-symbols-outlined text-xl ${moreActive ? "font-variation-fill-1" : ""}`}>menu</span>
        <span className="text-[9px] font-medium truncate w-full text-center leading-tight mt-0.5">More</span>
      </button>
    </nav>
  );
};

interface SidebarProps {
  onHelpClick?: () => void;
}

export function Sidebar({ onHelpClick }: SidebarProps) {
  const pathname = usePathname();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  // Viewport Y (center of the hovered icon) for the collapsed-rail tooltip.
  // The tooltip must be position:fixed — the icon nav is overflow-y-auto, which
  // forces overflow-x to clip too, so an absolutely-positioned tooltip gets cut
  // off at the rail edge. Fixed positioning escapes that clip; we supply the top.
  const [tooltipTop, setTooltipTop] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  // Default true so org-only links (e.g. Chat) don't flash out for genuine
  // organization accounts during the initial /api/settings load. Individual
  // accounts get isOrg=false once the fetch resolves, hiding those links.
  const [isOrg, setIsOrg] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserName(user.user_metadata?.name || user.email?.split('@')[0] || 'User');
        setUserEmail(user.email || '');
      }
    });

    // Reveal admin-only nav (Analytics) when the platform role is admin, and
    // hide org-only nav (Chat) for individual accounts.
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { isPlatformAdmin?: boolean; accountType?: string }) => {
        setIsAdmin(d.isPlatformAdmin === true);
        setIsOrg(d.accountType !== "individual");
      })
      .catch(() => {});

    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved === "false") setCollapsed(false);
  }, []);

  // Close the mobile drawer whenever the route changes (a nav link was tapped).
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    const supabase = createClient();
    // SEC-A15: hit the server logout first so it bumps the session epoch and
    // invalidates the lfx_session everywhere (not just this device). Best-effort
    // — the local cleanup below still runs if the request fails.
    await fetch('/api/auth/set-session', { method: 'DELETE' }).catch(() => {});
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

  // Collapsed icon bar: every visible route link, in nav order, so the rail
  // shows the same destinations as the expanded panel instead of a hardcoded
  // subset. Action items (Help / Sign out) are skipped here — Help has its own
  // button just below, and Sign out stays in the expanded panel.
  const visibleInRail = (item: NavLink) =>
    !!item.href && (!item.adminOnly || isAdmin) && (!item.orgOnly || isOrg);
  const iconBarItems: NavLink[] = NAV_GROUPS.flatMap((g) => g.items).filter(visibleInRail);

  // ─ Desktop: icon bar sidebar ───────────────────────────────────────────
  return (
    <>
      {/* Mobile bottom nav */}
      <MobileBottomNav
        onNavClick={handleNavClick}
        onMoreClick={() => setMobileMenuOpen(true)}
        moreActive={mobileMenuOpen}
      />

      {/* Mobile "More" drawer — the grouped nav (Workspace / Settings / Account) */}
      {mobileMenuOpen && (
        <div className="sm:hidden fixed inset-0 z-[60]">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-[84%] max-w-xs bg-surface-container border-r border-border-subtle flex flex-col animate-slide-right">
            {/* Header */}
            <div className="p-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 flex items-center justify-center shrink-0">
                  <img src="/logo.svg" alt="LeadFlowX" className="w-9 h-9" />
                </div>
                <span className="text-headline-lg font-bold tracking-tight truncate">LeadFlowX</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Workspace switcher (only shown when the user has 2+ workspaces) */}
            <WorkspaceSwitcher />

            {/* Grouped navigation */}
            <GroupedNav
              pathname={pathname}
              isAdmin={isAdmin}
              isOrg={isOrg}
              onHelpClick={onHelpClick}
              onNavigate={() => setMobileMenuOpen(false)}
              onSignOut={handleLogout}
            />

            {/* User profile */}
            <div className="p-4 border-t border-border-subtle">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                  <span className="text-sm font-bold">{userName ? userName.charAt(0).toUpperCase() : 'U'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{userName || "User"}</p>
                  <p className="text-xs text-text-secondary truncate">{userEmail || ""}</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop: collapsed icon bar */}
      <aside className="hidden sm:flex fixed left-0 top-0 bottom-0 bg-surface-container border-r border-border-subtle flex-col z-40" style={{ width: 'var(--spacing-sidebar-icon)' }}>
        {/* Header */}
        <div className="p-4 border-b border-border-subtle flex items-center justify-center">
          <div className="w-9 h-9 flex items-center justify-center">
            <img src="/logo.svg" alt="LeadFlowX" className="w-9 h-9" />
          </div>
        </div>

        {/* Navigation icons */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {iconBarItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            const isSettings = item.href === "/settings";
            return (
              <div key={item.href} className="relative">
                {/* Add separator line before Settings */}
                {isSettings && (
                  <div className="h-px bg-border-subtle mx-1 my-2" />
                )}
                <Link
                  href={item.href!}
                  onClick={handleNavClick}
                  onMouseEnter={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setHoveredItem(item.href!);
                    setTooltipTop(r.top + r.height / 2);
                  }}
                  onMouseLeave={() => setHoveredItem(null)}
                  data-tour={item.tourId}
                  aria-label={item.label}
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
                {/* Tooltip — position:fixed so the overflow-y-auto nav can't clip it */}
                {hoveredItem === item.href && collapsed && (
                  <div
                    className="fixed ml-2 -translate-y-1/2 px-3 py-1.5 bg-surface-container-high border border-border-subtle rounded-lg shadow-xl z-50 whitespace-nowrap animate-fade-in pointer-events-none"
                    style={{ top: tooltipTop, left: "var(--spacing-sidebar-icon)" }}
                  >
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
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setHoveredItem("__help");
                  setTooltipTop(r.top + r.height / 2);
                }}
                onMouseLeave={() => setHoveredItem(null)}
                className="flex items-center justify-center w-full py-2.5 rounded-lg transition-colors duration-200 text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
              >
                <span className="material-symbols-outlined text-xl">help</span>
              </button>
              {hoveredItem === "__help" && collapsed && (
                <div
                  className="fixed ml-2 -translate-y-1/2 px-3 py-1.5 bg-surface-container-high border border-border-subtle rounded-lg shadow-xl z-50 whitespace-nowrap animate-fade-in pointer-events-none"
                  style={{ top: tooltipTop, left: "var(--spacing-sidebar-icon)" }}
                >
                  <span className="text-xs font-medium text-text-primary">Help &amp; Docs</span>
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
          <aside className="fixed left-0 top-0 bottom-0 w-sidebar bg-surface-container border-r border-border-subtle flex-col z-50 animate-slide-right hidden sm:flex">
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

            {/* Grouped navigation (Workspace / Settings / Account) */}
            <GroupedNav
              pathname={pathname}
              isAdmin={isAdmin}
              isOrg={isOrg}
              onHelpClick={onHelpClick}
              onNavigate={handleNavClick}
              onSignOut={handleLogout}
            />

            {/* User profile */}
            <div className="p-4 border-t border-border-subtle">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                  <span className="text-sm font-bold">{userName ? userName.charAt(0).toUpperCase() : 'U'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{userName || "User"}</p>
                  <p className="text-xs text-text-secondary truncate">{userEmail || ""}</p>
                </div>
              </div>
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
