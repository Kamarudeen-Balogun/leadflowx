"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  typeIcons,
  typeColors,
  routeForType,
  timeAgo,
} from "@/lib/notification-meta";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  leadId: string | null;
  read: boolean;
  createdAt: string;
  data?: string | null;
}

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onRead?: () => void;
}

export function NotificationPanel({ isOpen, onClose, onRead }: NotificationPanelProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) fetchNotifications();
  }, [isOpen, fetchNotifications]);

  // Poll every 30 seconds when panel is open
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [isOpen, fetchNotifications]);

  // Lock background page scroll while the panel is open. Without this, scrolling
  // inside the panel on mobile chains to the page behind it (the panel scrolls,
  // then the whole app scrolls too). Restore the previous overflow on close.
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const markAllRead = async () => {
    // Optimistic: flip everything to read locally and drop the badge instantly,
    // then fire-and-forget the request. No refetch — the local state already
    // reflects the end state, so re-pulling the whole list just added latency.
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    onRead?.();
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    } catch (err) {
      console.error("Failed to mark all read:", err);
    }
  };

  const markRead = async (id: string) => {
    // Optimistic single mark — update this row and the count immediately.
    setNotifications((prev) =>
      prev.map((n) => (n.id === id && !n.read ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    onRead?.();
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, read: true }),
      });
    } catch (err) {
      console.error("Failed to mark read:", err);
    }
  };

  const deleteNotification = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setNotifications(prev => prev.filter(n => n.id !== id));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error("Failed to delete notification:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleClick = async (notif: Notification) => {
    // Fire-and-forget the read mark (it's optimistic) so navigation isn't
    // gated on the network round-trip.
    if (!notif.read) {
      void markRead(notif.id);
    }
    
    // Determine the route based on notification type
    let route = routeForType(notif.type);
    
    // If there's a leadId, go to the lead page
    if (notif.leadId) {
      route = `/leads/${notif.leadId}`;
    }
    
    // Special handling for duplicate notifications
    if (notif.type === "duplicate_rejected" || notif.type === "duplicate_merged") {
      route = "/pipeline?showDuplicates=true";
    }
    
    router.push(route);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop for mobile - covers entire screen except header */}
      <div 
        className="fixed inset-0 sm:hidden z-[100]" 
        style={{ top: '56px' }}
        onClick={onClose} 
      />
      {/* Panel - positioned below header on mobile with 50% height and horizontal spacing */}
      <div 
        className="fixed left-2 right-2 sm:absolute sm:right-2 sm:top-full sm:bottom-auto sm:mt-2 sm:w-96 sm:inset-x-auto sm:h-auto bg-surface-container border border-border-subtle shadow-2xl shadow-black/40 z-[101] overflow-hidden animate-scale-in sm:rounded-lg rounded-lg flex flex-col max-h-[50vh] sm:max-h-80"
        style={{ top: '60px' }}
      >
        <div className="flex items-center justify-between p-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-primary-light">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                className="text-xs text-text-secondary hover:text-primary transition-colors cursor-pointer"
                onClick={markAllRead}
              >
                Mark all read
              </button>
            )}
            <button
              className="p-1 rounded-lg hover:bg-surface-container text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              onClick={onClose}
              title="Close"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scroll-smooth">
          {loading && notifications.length === 0 ? (
            <div className="p-8 text-center">
              <span className="material-symbols-outlined text-2xl text-text-secondary animate-spin">progress_activity</span>
              <p className="text-sm text-text-secondary mt-2">Loading...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center">
              <span className="material-symbols-outlined text-3xl text-text-secondary/50">notifications_off</span>
              <p className="text-sm text-text-secondary mt-2">No notifications yet</p>
              <p className="text-xs text-text-secondary/60 mt-1">You&apos;ll see updates here</p>
            </div>
          ) : (
            notifications.map((notif, i) => (
              <div
                key={notif.id}
                className={`group p-4 border-b border-border-subtle/50 hover:bg-primary/5 transition-colors cursor-pointer animate-slide-up ${
                  !notif.read ? "bg-primary/[0.03]" : ""
                }`}
                style={{ animationDelay: `${i * 50}ms`, animationFillMode: "backwards" }}
                onClick={() => handleClick(notif)}
              >
                <div className="flex gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${typeColors[notif.type] || typeColors.system}`}>
                    <span className="material-symbols-outlined text-base">{typeIcons[notif.type] || typeIcons.system}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{notif.title}</p>
                      {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 animate-pulse" />}
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{notif.message}</p>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-text-secondary/60">{timeAgo(notif.createdAt)}</p>
                      <button
                        className={`opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-error/20 text-text-secondary hover:text-error transition-all ${
                          deletingId === notif.id ? "opacity-100" : ""
                        }`}
                        onClick={(e) => deleteNotification(notif.id, e)}
                        title="Delete notification"
                        disabled={deletingId === notif.id}
                      >
                        <span className={`material-symbols-outlined text-sm ${deletingId === notif.id ? "animate-spin" : ""}`}>
                          {deletingId === notif.id ? "progress_activity" : "delete"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Footer with quick actions */}
        <div className="p-3 border-t border-border-subtle bg-surface-container/50 flex items-center justify-between gap-2">
          <button
            className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-light transition-colors"
            onClick={() => {
              router.push("/notifications");
              onClose();
            }}
          >
            <span className="material-symbols-outlined text-sm">list_alt</span>
            View all notifications
          </button>
          <button
            className="text-xs text-text-secondary hover:text-primary transition-colors"
            onClick={() => {
              router.push("/settings");
              onClose();
            }}
          >
            Settings
          </button>
        </div>
      </div>
    </>
  );
}