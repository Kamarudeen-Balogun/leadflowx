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
export interface ChatMember {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
}
export interface ChatReplyRef {
  id: string;
  senderId: string;
  senderName: string;
  kind: string;
  preview: string | null; // null when the quoted message was deleted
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
  replyTo: ChatReplyRef | null;
  // client-only: optimistic send state
  pending?: boolean;
  failed?: boolean;
}

interface SendArgs {
  body?: string;
  kind?: string;
  attachmentKey?: string | null;
  attachmentMeta?: ChatAttachmentMeta | null;
  replyToId?: string | null;
  replyTo?: ChatReplyRef | null; // optimistic quote preview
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
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadsEnabled, setUploadsEnabled] = useState(true);

  // newest message timestamp we've seen, for incremental (?since=) fetches
  const latestRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  });
  const tempSeq = useRef(0);

  // The current user's sender shape, used to render optimistic (own) bubbles.
  // Own bubbles don't display name/avatar/badge, so a light placeholder is fine;
  // we refine it from any real row we've received for ourselves.
  const currentSenderRef = useRef<ChatMessage["sender"]>({
    id: "",
    name: null,
    email: "",
    avatarUrl: null,
    role: "member",
    title: null,
  });
  useEffect(() => {
    if (!currentUserId) return;
    const mine = messagesRef.current.find((m) => m.senderId === currentUserId && !m.pending);
    if (mine) currentSenderRef.current = mine.sender;
    else currentSenderRef.current = { ...currentSenderRef.current, id: currentUserId };
  }, [currentUserId, messages]);

  const mergeIncoming = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      const merged = Array.from(byId.values()).sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      // Advance the ?since cursor from the newest *server* row only — an
      // in-flight optimistic bubble carries a client timestamp that must not
      // move the cursor (it could skip real messages from others).
      for (let i = merged.length - 1; i >= 0; i--) {
        if (!merged[i].pending) {
          latestRef.current = merged[i].createdAt;
          break;
        }
      }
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
      if (Array.isArray(data.members)) setMembers(data.members as ChatMember[]);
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

  /**
   * Send a message. WhatsApp-style: the bubble appears INSTANTLY with a
   * "pending" clock, then swaps to the server's canonical row (sent tick) once
   * the POST returns. On failure the bubble is marked failed (retry-able).
   */
  const send = useCallback(
    async (args: SendArgs): Promise<boolean> => {
      const body = args.body || "";
      const kind = args.kind || "text";

      // Optimistic placeholder rendered immediately.
      const tempId = `temp-${Date.now()}-${tempSeq.current++}`;
      const optimistic: ChatMessage = {
        id: tempId,
        kind,
        body: body || null,
        attachmentUrl: null, // attachment preview resolves after the server row arrives
        attachmentMeta: args.attachmentMeta || null,
        senderId: currentUserId,
        sender: currentSenderRef.current,
        createdAt: new Date().toISOString(),
        editedAt: null,
        deleted: false,
        reactions: [],
        receipts: [],
        replyTo: args.replyTo || null,
        pending: true,
      };
      setMessages((prev) => [...prev, optimistic]);

      const payload: Record<string, unknown> = { kind, body };
      if (args.attachmentKey) {
        payload.attachmentKey = args.attachmentKey;
        payload.attachmentMeta = args.attachmentMeta;
      }
      if (args.replyToId) payload.replyToId = args.replyToId;

      try {
        const res = await fetch("/api/team/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await readJson(res);
        if (!res.ok) {
          // Keep the bubble but flag it failed so the user can retry.
          setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
          setError((data.error as string) || "Couldn't send that message.");
          return false;
        }
        // Replace the temp bubble with the canonical server row in-place.
        const serverMsg = data.message as ChatMessage;
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId && m.id !== serverMsg.id);
          const merged = [...withoutTemp, serverMsg].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
          latestRef.current = serverMsg.createdAt;
          return merged;
        });
        broadcastPing();
        return true;
      } catch {
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
        setError("Connection lost. Try sending again.");
        return false;
      }
    },
    [broadcastPing, currentUserId]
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
    members,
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

