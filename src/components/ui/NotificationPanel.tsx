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

  // Poll every 30 seconds when panel is open (less frequent to avoid scroll jank)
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

  const handleClick = async (notif: Notification) => {
    if (!notif.read) {
      await markRead(notif.id);
    }
    // Handle duplicate notifications - redirect to pipeline with duplicates modal open
    if (notif.type === "duplicate_rejected" || notif.type === "duplicate_merged") {
      router.push("/pipeline?showDuplicates=true");
      onClose();
      return;
    }
    if (notif.leadId) {
      router.push(`/leads/${notif.leadId}`);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 sm:hidden" onClick={onClose} />
      <div className="fixed inset-x-0 top-14 bottom-0 sm:absolute sm:right-0 sm:top-full sm:bottom-auto sm:mt-2 sm:w-96 sm:inset-x-auto glass-overlay shadow-2xl shadow-black/40 z-50 overflow-hidden animate-scale-in sm:rounded-lg">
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
            <button
              className="text-xs text-text-secondary hover:text-primary transition-colors cursor-pointer"
              onClick={markAllRead}
            >
              Mark all read
            </button>
            <button
              className="p-1 rounded-lg hover:bg-surface-container text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
              onClick={onClose}
              title="Close"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        </div>
        <div className="max-h-80 overflow-y-auto" style={{ scrollBehavior: "smooth" }}>
          {loading && notifications.length === 0 ? (
            <div className="p-8 text-center text-text-secondary text-sm">Loading...</div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-text-secondary text-sm">No notifications yet</div>
          ) : (
            notifications.map((notif, i) => (
              <div
                key={notif.id}
                className={`p-4 border-b border-border-subtle/50 hover:bg-primary/5 transition-colors cursor-pointer animate-slide-up ${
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
                    <p className="text-xs text-text-secondary/60 mt-1">{timeAgo(notif.createdAt)}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
