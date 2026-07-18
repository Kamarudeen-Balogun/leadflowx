"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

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

const typeIcons: Record<string, string> = {
  unsubscribe: "mail_lock",
  intent: "trending_up",
  enrichment: "auto_awesome",
  outreach: "draft",
  high_intent: "trending_up",
  system: "settings_suggest",
  error: "error",
  reply_positive: "thumb_up",
  reply_negative: "thumb_down",
  reply_questions: "help",
  reply_received: "mail",
  duplicate_rejected: "block",
  duplicate_merged: "merge_type",
  new_lead: "person_add",
  workflow: "account_tree",
  email_sent: "send",
  email_failed: "mark_email_read",
  lead_scored: "query_stats",
  lead_enriched: "psychology",
  draft_ready: "edit_note",
  telegram: "telegram",
  twitter: "group",
  linkedin: "work",
  credits_low: "account_balance_wallet",
  credits_added: "add_circle",
  subscription: "card_membership",
  ad_watched: "play_circle",
  reminder: "notifications_active",
};

const typeColors: Record<string, string> = {
  unsubscribe: "bg-error/15 text-error",
  intent: "bg-success/15 text-success",
  high_intent: "bg-success/15 text-success",
  enrichment: "bg-ai-purple/15 text-ai-purple-light",
  outreach: "bg-primary/15 text-primary-light",
  system: "bg-surface-container-highest text-text-secondary",
  error: "bg-error/15 text-error",
  reply_positive: "bg-success/15 text-success",
  reply_negative: "bg-error/15 text-error",
  reply_questions: "bg-warning/15 text-warning",
  reply_received: "bg-primary/15 text-primary-light",
  duplicate_rejected: "bg-error/15 text-error",
  duplicate_merged: "bg-warning/15 text-warning",
  new_lead: "bg-success/15 text-success",
  workflow: "bg-ai-purple/15 text-ai-purple-light",
  email_sent: "bg-primary/15 text-primary-light",
  email_failed: "bg-error/15 text-error",
  lead_scored: "bg-ai-purple/15 text-ai-purple-light",
  lead_enriched: "bg-ai-purple/15 text-ai-purple-light",
  draft_ready: "bg-success/15 text-success",
  telegram: "bg-primary/15 text-primary-light",
  twitter: "bg-primary/15 text-primary-light",
  linkedin: "bg-primary/15 text-primary-light",
  credits_low: "bg-warning/15 text-warning",
  credits_added: "bg-success/15 text-success",
  subscription: "bg-primary/15 text-primary-light",
  ad_watched: "bg-success/15 text-success",
  reminder: "bg-warning/15 text-warning",
};

// Map notification types to their destination routes
const typeRoutes: Record<string, string> = {
  unsubscribe: "/settings",
  intent: "/pipeline",
  enrichment: "/pipeline",
  outreach: "/pipeline",
  high_intent: "/pipeline",
  system: "/settings",
  error: "/settings",
  reply_positive: "/pipeline",
  reply_negative: "/pipeline",
  reply_questions: "/pipeline",
  reply_received: "/pipeline",
  duplicate_rejected: "/pipeline?showDuplicates=true",
  duplicate_merged: "/pipeline?showDuplicates=true",
  new_lead: "/pipeline",
  workflow: "/workflows",
  email_sent: "/pipeline",
  email_failed: "/pipeline",
  lead_scored: "/pipeline",
  lead_enriched: "/pipeline",
  draft_ready: "/pipeline",
  telegram: "/settings",
  twitter: "/settings",
  linkedin: "/settings",
  credits_low: "/settings/subscription",
  credits_added: "/settings/subscription",
  subscription: "/settings/subscription",
  ad_watched: "/settings/subscription",
  reminder: "/pipeline",
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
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

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    onRead?.();
    fetchNotifications();
  };

  const markRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read: true }),
    });
    onRead?.();
    fetchNotifications();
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
    if (!notif.read) {
      await markRead(notif.id);
    }
    
    // Determine the route based on notification type
    let route = typeRoutes[notif.type] || "/pipeline";
    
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
        {notifications.length > 0 && (
          <div className="p-3 border-t border-border-subtle bg-surface-container/50">
            <button
              className="w-full text-xs text-text-secondary hover:text-primary transition-colors text-center"
              onClick={() => {
                router.push("/settings");
                onClose();
              }}
            >
              Notification Settings
            </button>
          </div>
        )}
      </div>
    </>
  );
}