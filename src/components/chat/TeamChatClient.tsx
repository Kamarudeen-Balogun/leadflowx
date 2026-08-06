"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTeamChat, type ChatReplyRef } from "@/hooks/useTeamChat";
import { MessageBubble } from "./MessageBubble";
import { Composer } from "./Composer";
import { Toast } from "@/components/ui/Toast";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";

/**
 * Full-screen team chat. The header shows the workspace name + a back button
 * (to the team page) + the theme switcher. Messages render as bubbles with
 * role/office badges, reactions, WhatsApp-style read receipts, and attachment
 * previews; the composer sends text / emoji / files / images / videos / voice.
 *
 * Realtime: useTeamChat subscribes to a Supabase Broadcast channel scoped to
 * the active org and pulls new messages on each ping (plus a 12s poll safety
 * net). Read receipts are fired by an IntersectionObserver on scroll.
 */

export function TeamChatClient() {
  const router = useRouter();
  const [toast, setToast] = useState<{ message: string; variant: "success" | "info" | "error" | "warning"; icon: string } | null>(null);

  // The hook resolves the active org (id, name, real member count) from the
  // initial chat GET and drives the realtime channel itself — one source of
  // truth, no separate /api/workspace round-trip.
  const {
    messages,
    currentUserId,
    orgName,
    memberCount,
    members,
    loading,
    error,
    setError,
    uploadsEnabled,
    send,
    remove,
    toggleReaction,
    markRead,
  } = useTeamChat();

  const showToast = useCallback((message: string, variant: "success" | "info" | "error" | "warning" = "error", icon = "info") => {
    setToast({ message, variant, icon });
  }, []);

  // Active reply target (WhatsApp-style quote).
  const [replyTo, setReplyTo] = useState<ChatReplyRef | null>(null);
  // Briefly highlight a message we jumped to.
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // Lookup maps derived from the loaded roster/messages.
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  // How many messages reply to a given message id (drives the sender's tag icon).
  const replyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of messages) {
      if (m.replyTo) counts.set(m.replyTo.id, (counts.get(m.replyTo.id) || 0) + 1);
    }
    return counts;
  }, [messages]);

  // Scroll to a message by id and flash it.
  const jumpToMessage = useCallback((id: string) => {
    const el = scrollRef.current?.querySelector(`[data-msg-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightId(id);
      window.setTimeout(() => setHighlightId((cur) => (cur === id ? null : cur)), 1500);
    } else {
      showToast("That message isn't loaded here.", "info", "info");
    }
  }, [showToast]);

  // Start a reply to a specific message.
  const startReply = useCallback(
    (m: (typeof messages)[number]) => {
      const name = m.sender.name || m.sender.email.split("@")[0];
      const preview = m.body
        ? m.body.slice(0, 120)
        : m.kind === "image"
        ? "📷 Photo"
        : m.kind === "video"
        ? "🎬 Video"
        : m.kind === "voice"
        ? "🎤 Voice note"
        : m.kind === "file"
        ? "📎 Document"
        : "Message";
      setReplyTo({ id: m.id, senderId: m.senderId, senderName: name, kind: m.kind, preview });
    },
    []
  );

  // Jump to the first message that replies to `id` (used by the tag icon).
  const jumpToRepliesOf = useCallback(
    (id: string) => {
      const reply = messages.find((m) => m.replyTo?.id === id);
      if (reply) jumpToMessage(reply.id);
    },
    [messages, jumpToMessage]
  );

  // Scroll to bottom on new messages (unless the user scrolled up).
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);
  useEffect(() => {
    const el = scrollRef.current;
    // scrollTo (a method call) rather than assigning el.scrollTop keeps the
    // React Compiler's immutability check happy; both do an instant jump.
    if (el && atBottomRef.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages.length, messages[messages.length - 1]?.body, messages[messages.length - 1]?.attachmentUrl]);

  // WhatsApp-style receipts: when a message becomes visible, mark it read.
  const onMessageVisible = useCallback(
    (messageId: string) => {
      markRead([messageId]).catch(() => {});
    },
    [markRead]
  );

  // Group messages into "day" separators.
  const dayOf = (iso: string) => new Date(iso).toDateString();
  let lastDay = "";

  return (
    <div className="h-[100dvh] flex flex-col bg-surface text-text-primary overflow-hidden">
      {/* ── Header (fixed; never scrolls) ── */}
      <header className="flex items-center gap-2 px-3 sm:px-4 h-14 border-b border-border-subtle bg-surface-container shrink-0">
        <button
          onClick={() => router.push("/settings/team")}
          className="w-9 h-9 flex items-center justify-center rounded-full text-text-secondary hover:bg-surface-container-high hover:text-text-primary transition-colors"
          title="Back to team"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="material-symbols-outlined text-primary">forum</span>
          <div className="min-w-0">
            <h1 className="text-sm font-bold truncate">Team Chat · {orgName}</h1>
            <p className="text-[11px] text-text-secondary">{memberCount} member{memberCount === 1 ? "" : "s"}</p>
          </div>
        </div>
        <ThemeSwitcher />
      </header>

      {/* ── Messages (the ONLY scrollable region) ── */}
      <div ref={scrollRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-3">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-text-secondary">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">Loading conversation…</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-text-secondary">
            <span className="material-symbols-outlined text-4xl text-border-subtle">chat_bubble</span>
            <p className="text-sm">No messages yet — start the conversation!</p>
          </div>
        ) : (
          messages.map((m) => {
            const d = dayOf(m.createdAt);
            const showDay = d !== lastDay;
            lastDay = d;
            return (
              <div key={m.id}>
                {showDay && (
                  <div className="flex justify-center my-3">
                    <span className="text-[10px] font-medium text-text-secondary bg-surface-container-high px-2.5 py-1 rounded-full">
                      {new Date(m.createdAt).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                    </span>
                  </div>
                )}
                <MessageBubble
                  message={m}
                  isOwn={m.senderId === currentUserId}
                  canDelete={m.senderId === currentUserId || ["owner", "admin"].includes(m.sender.role)}
                  memberCount={memberCount}
                  members={memberMap}
                  highlight={highlightId === m.id}
                  repliedByCount={replyCounts.get(m.id) || 0}
                  onJumpToReplies={() => jumpToRepliesOf(m.id)}
                  onReply={() => startReply(m)}
                  onJumpToReply={(id) => jumpToMessage(id)}
                  onReact={(emoji) => toggleReaction(m.id, emoji)}
                  onDelete={() => {
                    remove(m.id).then((ok) => {
                      if (!ok) showToast("Couldn't delete that message.");
                    });
                  }}
                  onCopy={(text) => {
                    navigator.clipboard?.writeText(text).then(
                      () => showToast("Copied", "success", "check"),
                      () => showToast("Couldn't copy.", "error", "error")
                    );
                  }}
                  onMessageVisible={() => onMessageVisible(m.id)}
                />
              </div>
            );
          })
        )}
      </div>

      {/* ── Composer ── */}
      <Composer
        onSend={async (args) => {
          const ok = await send(args);
          if (!ok) showToast("Couldn't send that message.");
          return ok;
        }}
        onError={(msg) => showToast(msg, "error", "error")}
        uploadsEnabled={uploadsEnabled}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {error && (
        <div className="px-3 py-1.5 bg-error/10 text-error text-xs flex items-center justify-between gap-2">
          <span className="truncate">{error}</span>
          <button onClick={() => setError(null)} className="shrink-0 hover:underline">Dismiss</button>
        </div>
      )}

      {toast && <Toast message={toast.message} variant={toast.variant} icon={toast.icon} onClose={() => setToast(null)} />}
    </div>
  );
}
