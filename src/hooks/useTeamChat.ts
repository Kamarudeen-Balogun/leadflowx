"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * useTeamChat — all state + actions for the team chat, scoped to the caller's
 * ACTIVE organization (the server derives the org from the session, so there's
 * no orgId to pass and no way to read another team's messages).
 *
 * Realtime: we use Supabase Broadcast (ships inside supabase-js, no new vendor).
 * The broadcast payload carries only a lightweight PING — never message content
 * — so even if the channel name were guessed, no message text leaks. On a ping,
 * receivers pull fresh data through the authenticated API, which enforces org
 * membership. A slow poll (12s) is a safety net when realtime is disconnected.
 */

export interface ChatReactionGroup {
  emoji: string;
  userIds: string[];
}
export interface ChatReceipt {
  userId: string;
  readAt: string;
}
export interface ChatAttachmentMeta {
  name?: string;
  size?: number;
  mime?: string;
  durationMs?: number;
}
export interface ChatMessage {
  id: string;
  kind: string; // text | image | voice | video | file
  body: string | null;
  attachmentUrl: string | null; // short-lived presigned GET url
  attachmentMeta: ChatAttachmentMeta | null;
  senderId: string;
  sender: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
    role: string;
    title: string | null;
  };
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  reactions: ChatReactionGroup[];
  receipts: ChatReceipt[];
  // client-only: optimistic send in flight
  pending?: boolean;
}

interface SendArgs {
  body?: string;
  kind?: string;
  attachmentKey?: string | null;
  attachmentMeta?: ChatAttachmentMeta | null;
}

const POLL_MS = 12000;

async function readJson(res: Response): Promise<Record<string, unknown>> {
  // Never let a non-JSON error body (e.g. an HTML 500 page) throw a
  // "Unexpected token" parse error at the call site.
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export function useTeamChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [orgId, setOrgId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState<string>("");
  const [memberCount, setMemberCount] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadsEnabled, setUploadsEnabled] = useState(true);

  // newest message timestamp we've seen, for incremental (?since=) fetches
  const latestRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  const mergeIncoming = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      const merged = Array.from(byId.values()).sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const newest = merged[merged.length - 1];
      if (newest) latestRef.current = newest.createdAt;
      return merged;
    });
  }, []);

  /** Full (initial) load. */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/team/chat", { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) {
        setError((data.error as string) || "Couldn't load the conversation.");
        return;
      }
      const msgs = (data.messages as ChatMessage[]) || [];
      setMessages(msgs);
      setCurrentUserId((data.currentUserId as string) || "");
      if (data.organizationId) setOrgId(data.organizationId as string);
      if (data.organizationName) setOrgName(data.organizationName as string);
      if (typeof data.memberCount === "number") setMemberCount(data.memberCount as number);
      if (typeof data.uploadsEnabled === "boolean") setUploadsEnabled(data.uploadsEnabled as boolean);
      latestRef.current = msgs.length ? msgs[msgs.length - 1].createdAt : null;
      setError(null);
    } catch {
      setError("Couldn't reach the chat server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  /** Incremental pull of anything newer than what we have. */
  const pullNew = useCallback(async () => {
    const since = latestRef.current;
    const url = since ? `/api/team/chat?since=${encodeURIComponent(since)}` : "/api/team/chat";
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await readJson(res);
      mergeIncoming((data.messages as ChatMessage[]) || []);
    } catch {
      /* transient — the poll will retry */
    }
  }, [mergeIncoming]);

  // Initial load
  useEffect(() => {
    load();
  }, [load]);

  // Realtime + polling fallback
  useEffect(() => {
    if (!orgId) return;
    const supabase = createClient();
    const channel = supabase.channel(`org-chat-${orgId}`, {
      config: { broadcast: { self: false } },
    });
    channel
      .on("broadcast", { event: "ping" }, () => {
        pullNew();
      })
      .subscribe();

    const poll = setInterval(pullNew, POLL_MS);
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [orgId, pullNew]);

  /** Tell other members something changed so they pull. */
  const broadcastPing = useCallback(() => {
    if (!orgId) return;
    const supabase = createClient();
    const channel = supabase.channel(`org-chat-${orgId}`);
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel.send({ type: "broadcast", event: "ping", payload: {} });
        // brief detach; a fresh ephemeral channel per ping keeps this simple
        setTimeout(() => supabase.removeChannel(channel), 500);
      }
    });
  }, [orgId]);

  /** Send a message (insert the server's canonical row after it responds). */
  const send = useCallback(
    async (args: SendArgs): Promise<boolean> => {
      const body = args.body || "";
      const kind = args.kind || "text";
      const payload: Record<string, unknown> = { kind, body };
      if (args.attachmentKey) {
        payload.attachmentKey = args.attachmentKey;
        payload.attachmentMeta = args.attachmentMeta;
      }
      try {
        const res = await fetch("/api/team/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await readJson(res);
        if (!res.ok) {
          setError((data.error as string) || "Couldn't send that message.");
          return false;
        }
        mergeIncoming([data.message as ChatMessage]);
        broadcastPing();
        return true;
      } catch {
        setError("Connection lost. Try sending again.");
        return false;
      }
    },
    [mergeIncoming, broadcastPing]
  );

  /** Soft-delete a message. */
  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/team/chat/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (res.ok) {
          setMessages((prev) =>
            prev.map((m) => (m.id === id ? { ...m, deleted: true, body: null, attachmentUrl: null } : m))
          );
          broadcastPing();
          return true;
        }
        const data = await readJson(res);
        setError((data.error as string) || "Couldn't delete that message.");
      } catch {
        setError("Couldn't delete that message.");
      }
      return false;
    },
    [broadcastPing]
  );

  /** Toggle an emoji reaction for the current user (optimistic). */
  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      try {
        const res = await fetch(`/api/team/chat/${encodeURIComponent(messageId)}/react`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emoji }),
        });
        const data = await readJson(res);
        if (!res.ok || data.reacted === undefined) return;
        const reacted = !!data.reacted;
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== messageId) return m;
            const groups = m.reactions.map((g) => ({ ...g, userIds: [...g.userIds] }));
            const idx = groups.findIndex((g) => g.emoji === emoji);
            if (reacted) {
              if (idx >= 0) {
                if (!groups[idx].userIds.includes(currentUserId)) groups[idx].userIds.push(currentUserId);
              } else {
                groups.push({ emoji, userIds: [currentUserId] });
              }
            } else if (idx >= 0) {
              groups[idx].userIds = groups[idx].userIds.filter((u) => u !== currentUserId);
              if (!groups[idx].userIds.length) groups.splice(idx, 1);
            }
            return { ...m, reactions: groups };
          })
        );
        broadcastPing();
      } catch {
        /* soft error — reaction failed silently */
      }
    },
    [broadcastPing, currentUserId]
  );

  /** Mark a batch of messages read by the current user (WhatsApp receipts). */
  const markRead = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      try {
        await fetch("/api/team/chat/read", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageIds: ids }),
        });
        setMessages((prev) =>
          prev.map((m) => {
            if (!ids.includes(m.id)) return m;
            if (m.receipts.some((r) => r.userId === currentUserId)) return m;
            return { ...m, receipts: [...m.receipts, { userId: currentUserId, readAt: new Date().toISOString() }] };
          })
        );
      } catch {
        /* transient */
      }
    },
    [currentUserId]
  );

  return {
    messages,
    currentUserId,
    orgId,
    orgName,
    memberCount,
    loading,
    error,
    setError,
    uploadsEnabled,
    setUploadsEnabled,
    send,
    remove,
    toggleReaction,
    markRead,
    reload: load,
  };
}

