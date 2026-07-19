"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import {
  iconForType,
  colorForType,
  routeForType,
  timeAgo,
  matchesCategory,
  NOTIFICATION_CATEGORIES,
  type NotificationCategoryKey,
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

type SortOrder = "newest" | "oldest";
type ReadFilter = "all" | "unread" | "read";

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<NotificationCategoryKey>("all");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/notifications?limit=200");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read: true }),
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllRead = async () => {
    setBusy(true);
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } finally {
      setBusy(false);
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
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete notification:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleClick = async (notif: Notification) => {
    if (!notif.read) await markRead(notif.id);

    let route = routeForType(notif.type);
    if (notif.leadId) route = `/leads/${notif.leadId}`;
    if (notif.type === "duplicate_rejected" || notif.type === "duplicate_merged") {
      route = "/pipeline?showDuplicates=true";
    }
    router.push(route);
  };

  // Count per category (respects the read filter so the badge matches the list).
  const readFiltered = useMemo(
    () =>
      notifications.filter((n) => {
        if (readFilter === "unread") return !n.read;
        if (readFilter === "read") return n.read;
        return true;
      }),
    [notifications, readFilter]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of NOTIFICATION_CATEGORIES) {
      counts[cat.key] = readFiltered.filter((n) =>
        matchesCategory(n.type, cat.key)
      ).length;
    }
    return counts;
  }, [readFiltered]);

  const visible = useMemo(() => {
    const filtered = readFiltered.filter((n) => matchesCategory(n.type, category));
    const sorted = [...filtered].sort((a, b) => {
      const at = new Date(a.createdAt).getTime();
      const bt = new Date(b.createdAt).getTime();
      return sort === "newest" ? bt - at : at - bt;
    });
    return sorted;
  }, [readFiltered, category, sort]);

  const totalUnread = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">notifications</span>
            Notifications
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {totalUnread > 0
              ? `${totalUnread} unread of ${notifications.length}`
              : `${notifications.length} total`}
          </p>
        </div>
        {totalUnread > 0 && (
          <button
            onClick={markAllRead}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50 min-h-[44px]"
          >
            <span className="material-symbols-outlined text-base">done_all</span>
            Mark all read
          </button>
        )}
      </header>

      {/* Category tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {NOTIFICATION_CATEGORIES.map((cat) => {
          const active = category === cat.key;
          const count = categoryCounts[cat.key] ?? 0;
          return (
            <button
              key={cat.key}
              onClick={() => setCategory(cat.key)}
              className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                active
                  ? "bg-primary text-white"
                  : "bg-surface-container text-text-secondary hover:text-text-primary hover:bg-surface-container-high"
              }`}
            >
              <span className="material-symbols-outlined text-base">{cat.icon}</span>
              {cat.label}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  active ? "bg-white/20" : "bg-surface-container-highest"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sort + read filter controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg bg-surface-container p-1">
          {(["all", "unread", "read"] as ReadFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setReadFilter(f)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                readFilter === f
                  ? "bg-primary text-white"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex rounded-lg bg-surface-container p-1">
          <button
            onClick={() => setSort("newest")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              sort === "newest"
                ? "bg-primary text-white"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Newest
          </button>
          <button
            onClick={() => setSort("oldest")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              sort === "oldest"
                ? "bg-primary text-white"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Oldest
          </button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <GlassCard>
          <div className="p-8 text-center">
            <span className="material-symbols-outlined text-2xl text-text-secondary animate-spin">
              progress_activity
            </span>
            <p className="text-sm text-text-secondary mt-2">Loading notifications...</p>
          </div>
        </GlassCard>
      ) : visible.length === 0 ? (
        <GlassCard>
          <div className="p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-text-secondary/50">
              notifications_off
            </span>
            <p className="text-sm text-text-secondary mt-3">No notifications here</p>
            <p className="text-xs text-text-secondary/60 mt-1">
              Try a different category or filter
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="space-y-2">
          {visible.map((notif) => (
            <div
              key={notif.id}
              onClick={() => handleClick(notif)}
              className={`group flex gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                notif.read
                  ? "border-border-subtle bg-surface-container/40 hover:bg-surface-container"
                  : "border-primary/30 bg-primary/[0.04] hover:bg-primary/[0.07]"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${colorForType(
                  notif.type
                )}`}
              >
                <span className="material-symbols-outlined text-lg">
                  {iconForType(notif.type)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-text-primary truncate">
                    {notif.title}
                  </p>
                  {!notif.read && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  )}
                </div>
                <p className="text-xs text-text-secondary mt-0.5 line-clamp-2">
                  {notif.message}
                </p>
                <p className="text-xs text-text-secondary/60 mt-1">
                  {timeAgo(notif.createdAt)}
                </p>
              </div>
              <button
                onClick={(e) => deleteNotification(notif.id, e)}
                title="Delete notification"
                disabled={deletingId === notif.id}
                className="self-start p-2 rounded-lg text-text-secondary hover:bg-error/20 hover:text-error transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
              >
                <span
                  className={`material-symbols-outlined text-base ${
                    deletingId === notif.id ? "animate-spin" : ""
                  }`}
                >
                  {deletingId === notif.id ? "progress_activity" : "delete"}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
