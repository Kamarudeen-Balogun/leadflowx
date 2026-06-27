"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Pipeline", href: "/pipeline", icon: "view_kanban" },
  { label: "AI Agents", href: "/agents", icon: "psychology", badge: "ACTIVE" },
  { label: "Duplicates", href: "/duplicates", icon: "content_copy" },
  { label: "Email Setup", href: "/email-setup", icon: "mail" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [userName, setUserName] = useState("");
  const [userRole, setUserRole] = useState("");
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, string>) => {
        setUserName(data.name || "");
        setUserRole(data.role || "");
      })
      .catch(() => {});

    // Load saved collapsed state
    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved === "true") {
      setCollapsed(true);
      document.documentElement.style.setProperty("--sidebar-width", "5rem");
    }
  }, []);

  const handleToggle = () => {
    const newState = !collapsed;
    setCollapsed(newState);
    localStorage.setItem("sidebar-collapsed", String(newState));
    document.documentElement.style.setProperty(
      "--sidebar-width",
      newState ? "5rem" : "var(--spacing-sidebar)"
    );
  };

  return (
    <>
      <aside
        className="fixed left-0 top-0 bottom-0 bg-surface-container border-r border-border-subtle flex flex-col z-40 transition-all duration-300 ease-in-out"
        style={{ width: "var(--sidebar-width)" }}
      >
        {/* Header with toggle */}
        <div className="p-4 border-b border-border-subtle">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center shrink-0">
              <img src="/logo.svg" alt="LeadFlowX" className="w-9 h-9" />
            </div>
            <span
              className={`text-headline-lg font-bold tracking-tight whitespace-nowrap overflow-hidden transition-all duration-300 ${
                collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
              }`}
            >
              LeadFlowX
            </span>
          </div>
          {/* Toggle button */}
          <button
            onClick={handleToggle}
            className="absolute top-5 -right-3 w-6 h-6 rounded-full bg-surface-container-high border border-border-subtle flex items-center justify-center text-text-secondary hover:text-primary hover:border-primary transition-all duration-200 z-50 shadow-lg"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span
              className={`material-symbols-outlined text-sm transition-transform duration-300 ${
                collapsed ? "rotate-0" : "rotate-180"
              }`}
            >
              chevron_left
            </span>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-semibold uppercase tracking-wider transition-all duration-200 group relative ${
                  isActive
                    ? "bg-primary/10 text-primary-light"
                    : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
                } ${collapsed ? "justify-center" : ""}`}
                title={collapsed ? item.label : undefined}
              >
                {isActive && !collapsed && (
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-full" />
                )}
                <span
                  className={`material-symbols-outlined text-xl shrink-0 ${
                    isActive ? "font-variation-fill-1" : ""
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${
                    collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
                  }`}
                >
                  {item.label}
                </span>
                {item.badge && !collapsed && (
                  <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary whitespace-nowrap">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User profile */}
        <div className="p-4 border-t border-border-subtle">
          <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary shrink-0">
              <span className="material-symbols-outlined text-lg">person</span>
            </div>
            <div
              className={`flex-1 min-w-0 overflow-hidden transition-all duration-300 ${
                collapsed ? "w-0 opacity-0" : "w-auto opacity-100"
              }`}
            >
              <p className="text-sm font-medium truncate">{userName || "User"}</p>
              <p className="text-xs text-text-secondary truncate">{userRole || "LeadFlowX User"}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Spacer for main content */}
      <div
        className="fixed left-0 top-0 bottom-0 transition-all duration-300 ease-in-out"
        style={{ width: "var(--sidebar-width)" }}
      />
    </>
  );
}
