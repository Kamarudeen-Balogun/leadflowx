"use client";

import { notifications } from "@/lib/mock-data";

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const typeIcons: Record<string, string> = {
  intent: "trending_up",
  enrichment: "auto_awesome",
  outreach: "draft",
  system: "settings_suggest",
};

const typeColors: Record<string, string> = {
  intent: "bg-tertiary/15 text-tertiary",
  enrichment: "bg-secondary/15 text-secondary-light",
  outreach: "bg-primary/15 text-primary-light",
  system: "bg-surface-container-highest text-text-secondary",
};

export function NotificationPanel({ isOpen, onClose }: NotificationPanelProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute right-0 top-full mt-2 w-96 glass-overlay shadow-2xl shadow-black/40 z-50 overflow-hidden animate-scale-in">
        <div className="flex items-center justify-between p-4 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-primary-light">
                {unreadCount}
              </span>
            )}
          </div>
          <button className="text-xs text-text-secondary hover:text-primary transition-colors cursor-pointer">
            Mark all read
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.map((notif, i) => (
            <div
              key={notif.id}
              className={`p-4 border-b border-border-subtle/50 hover:bg-primary/5 transition-colors cursor-pointer animate-slide-up ${
                !notif.read ? "bg-primary/[0.03]" : ""
              }`}
              style={{ animationDelay: `${i * 50}ms`, animationFillMode: "backwards" }}
            >
              <div className="flex gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${typeColors[notif.type]}`}>
                  <span className="material-symbols-outlined text-base">{typeIcons[notif.type]}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{notif.title}</p>
                    {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 animate-pulse" />}
                  </div>
                  <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">{notif.message}</p>
                  <p className="text-xs text-text-secondary/60 mt-1">{notif.time}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-border-subtle">
          <button className="w-full text-center text-xs text-primary hover:text-primary-light transition-colors font-medium cursor-pointer">
            View all notifications
          </button>
        </div>
      </div>
    </>
  );
}
