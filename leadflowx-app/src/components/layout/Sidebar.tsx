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

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, string>) => {
        setUserName(data.name || "");
        setUserRole(data.role || "");
      })
      .catch(() => {});
  }, []);

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-sidebar bg-surface-container border-r border-border-subtle flex flex-col z-40">
      <div className="p-6 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-lg">bolt</span>
          </div>
          <span className="text-headline-lg font-bold tracking-tight">LeadFlowX</span>
        </div>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-label-md font-semibold uppercase tracking-wider transition-colors duration-200 group relative ${
                isActive
                  ? "bg-primary/10 text-primary-light"
                  : "text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
              }`}
            >
              {isActive && (
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-full" />
              )}
              <span
                className={`material-symbols-outlined text-xl ${
                  isActive ? "font-variation-fill-1" : ""
                }`}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
              {item.badge && (
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border-subtle">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center text-text-secondary">
            <span className="material-symbols-outlined text-lg">person</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{userName || "User"}</p>
            <p className="text-xs text-text-secondary truncate">{userRole || "LeadFlowX User"}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
