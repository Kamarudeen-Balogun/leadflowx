"use client";

import { useState, useEffect, useCallback } from "react";
import { NewLeadModal } from "@/components/ui/NewLeadModal";
import { NotificationPanel } from "@/components/ui/NotificationPanel";

export function TopNav() {
  const [showNewLead, setShowNewLead] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?unread=true");
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch {
      // silently fail — badge just stays at 0
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 10000);
    return () => clearInterval(interval);
  }, [fetchUnread]);

  // Expose refetch so NotificationPanel can trigger immediate badge update
  const onNotificationsRead = useCallback(() => {
    fetchUnread();
  }, [fetchUnread]);

  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-bg-deep/80 backdrop-blur-md border-b border-border-subtle flex items-center justify-between px-8">
        <div className="relative w-80">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-lg">
            search
          </span>
          <input
            type="text"
            placeholder="Search leads, companies, actions..."
            className="w-full bg-surface-container border border-border-subtle rounded-full pl-10 pr-4 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-colors"
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-lg text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors"
            >
              <span className="material-symbols-outlined">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full shadow-[0_0_6px_rgba(239,68,68,0.6)]" />
              )}
            </button>
            <NotificationPanel isOpen={showNotifications} onClose={() => setShowNotifications(false)} onRead={onNotificationsRead} />
          </div>

          <button
            onClick={() => setShowNewLead(true)}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-lg">add</span>
            New Lead
          </button>
        </div>
      </header>

      <NewLeadModal isOpen={showNewLead} onClose={() => setShowNewLead(false)} />
    </>
  );
}
