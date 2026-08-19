"use client";

import { useState, useRef, useEffect } from "react";
import { roleIcon, roleAccent, roleLabel } from "@/lib/roles";
import { EmojiPicker } from "./EmojiPicker";
import type { ChatMessage, ChatMember } from "@/hooks/useTeamChat";

/** Format bytes as a compact human string. */
function fmtSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Renders the attachment for a message according to its kind. */
function Attachment({ message }: { message: ChatMessage }) {
  const url = message.attachmentUrl;
  const meta = message.attachmentMeta;
  if (!url) {
    // Attachment exists on the message but R2 isn't returning a URL (not
    // configured, or expired) — show a friendly, non-broken placeholder.
    return (
      <div className="flex items-center gap-2 text-sm text-text-secondary italic">
        <span className="material-symbols-outlined text-base">attachment</span>
        Attachment unavailable
      </div>
    );
  }
  switch (message.kind) {
    case "image":
      return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote chat attachment (dynamic URL), not a bundled asset */}
          <img src={url} alt={meta?.name || "image"} className="rounded-lg max-h-72 w-auto object-cover" loading="lazy" />
        </a>
      );
    case "video":
      return <video src={url} controls className="rounded-lg max-h-72 w-full" preload="metadata" />;
    case "voice":
      return (
        <div className="flex items-center gap-2 min-w-[200px]">
          <span className="material-symbols-outlined text-primary">graphic_eq</span>
          <audio src={url} controls className="h-9 w-full" preload="metadata" />
        </div>
      );
    default:
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={meta?.name}
          className="flex items-center gap-3 min-w-[200px] p-2 rounded-lg bg-surface-container hover:bg-surface-container-high transition-colors"
        >
          <span className="material-symbols-outlined text-primary text-2xl">description</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{meta?.name || "Document"}</p>
            <p className="text-[10px] text-text-secondary">{fmtSize(meta?.size)}</p>
          </div>
          <span className="material-symbols-outlined text-text-secondary">download</span>
        </a>
      );
  }
}

interface BodyProps {
  message: ChatMessage;
  isOwn: boolean;
  canDelete: boolean;
  onReact: (emoji: string) => void;
  onCopy: (text: string) => void;
  onDelete: () => void;
  onReply: () => void;
  onJumpToReply?: (id: string) => void;
  showPicker: boolean;
  setShowPicker: (v: boolean) => void;
  showMenu: boolean;
  setShowMenu: (v: boolean) => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
}

function MessageBubbleBody({
  message,
  isOwn,
  canDelete,
  onReact,
  onCopy,
  onDelete,
  onReply,
  onJumpToReply,
  showPicker,
  setShowPicker,
  showMenu,
  setShowMenu,
  menuRef,
}: BodyProps) {
  const hasAttachment = message.kind !== "text";
  return (
    <div className="relative flex items-center gap-1" ref={menuRef}>
      {/* Hover actions (reply / react / copy / more) — order flips for own messages */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 ${
          isOwn ? "right-full mr-1" : "left-full ml-1"
        } opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 z-10`}
      >
        <button
          onClick={onReply}
          className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-container-high border border-border-subtle text-text-secondary hover:text-primary"
          title="Reply"
        >
          <span className="material-symbols-outlined text-base">reply</span>
        </button>
        <button
          onClick={() => setShowPicker(!showPicker)}
          className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-container-high border border-border-subtle text-text-secondary hover:text-primary"
          title="React"
        >
          <span className="material-symbols-outlined text-base">add_reaction</span>
        </button>
        {message.body && (
          <button
            onClick={() => onCopy(message.body || "")}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-container-high border border-border-subtle text-text-secondary hover:text-primary"
            title="Copy text"
          >
            <span className="material-symbols-outlined text-base">content_copy</span>
          </button>
        )}
        {(isOwn || canDelete) && (
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-container-high border border-border-subtle text-text-secondary hover:text-error"
            title="Delete"
          >
            <span className="material-symbols-outlined text-base">delete</span>
          </button>
        )}
      </div>

      {/* Emoji picker popover */}
      {showPicker && (
        <div className={`absolute bottom-full mb-1 z-20 ${isOwn ? "right-0" : "left-0"}`}>
          <EmojiPicker
            quickBar
            onPick={(e) => {
              onReact(e);
              setShowPicker(false);
            }}
          />
        </div>
      )}

      {/* Delete confirm popover */}
      {showMenu && (
        <div className={`absolute bottom-full mb-1 z-20 ${isOwn ? "right-0" : "left-0"} w-40 rounded-lg bg-surface-container-high border border-border-subtle shadow-xl p-1`}>
          <button
            onClick={() => {
              onDelete();
              setShowMenu(false);
            }}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-error hover:bg-error/10"
          >
            <span className="material-symbols-outlined text-base">delete</span>
            Delete message
          </button>
        </div>
      )}

      <div
        className={`px-3 py-2 rounded-2xl ${
          isOwn
            ? "bg-primary text-white rounded-br-md"
            : "bg-surface-container-high text-text-primary rounded-bl-md"
        }`}
      >
        {/* Quoted reply (tap to jump to the original) */}
        {message.replyTo && (
          <button
            type="button"
            onClick={() => message.replyTo && onJumpToReply?.(message.replyTo.id)}
            className={`w-full text-left mb-1.5 flex flex-col gap-0.5 rounded-lg px-2 py-1 border-l-2 ${
              isOwn
                ? "bg-white/15 border-white/70"
                : "bg-primary/10 border-primary"
            }`}
          >
            <span className={`text-[11px] font-semibold ${isOwn ? "text-white/90" : "text-primary"}`}>
              {message.replyTo.senderName}
            </span>
            <span className={`text-[11px] truncate ${isOwn ? "text-white/80" : "text-text-secondary"}`}>
              {message.replyTo.preview ?? "Message unavailable"}
            </span>
          </button>
        )}
        {hasAttachment && (
          <div className={message.body ? "mb-1.5" : ""}>
            <Attachment message={message} />
          </div>
        )}
        {message.body && <p className="text-sm whitespace-pre-wrap break-words">{message.body}</p>}
      </div>
    </div>
  );
}

interface Props {
  message: ChatMessage;
  isOwn: boolean;
  canDelete: boolean;
  memberCount: number;
  members?: Map<string, ChatMember>;
  onReact: (emoji: string) => void;
  onDelete: () => void;
  onCopy: (text: string) => void;
  onReply: () => void;
  onJumpToReply?: (id: string) => void;
  onMessageVisible?: () => void;
  highlight?: boolean;
  repliedByCount?: number;
  onJumpToReplies?: () => void;
}

export function MessageBubble({ message, isOwn, canDelete, memberCount, members, onReact, onDelete, onCopy, onReply, onJumpToReply, onMessageVisible, highlight, repliedByCount, onJumpToReplies }: Props) {
  const [showPicker, setShowPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showReceipts, setShowReceipts] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Fire a read receipt once, when this (non-own) message scrolls into view.
  const seenRef = useRef(false);
  useEffect(() => {
    if (isOwn || !onMessageVisible || seenRef.current) return;
    const el = rootRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && !seenRef.current) {
            seenRef.current = true;
            onMessageVisible();
            obs.disconnect();
          }
        }
      },
      { threshold: 0.6 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isOwn, onMessageVisible]);

  useEffect(() => {
    if (!showMenu && !showPicker && !showReceipts) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
        setShowPicker(false);
      }
      if (receiptRef.current && !receiptRef.current.contains(e.target as Node)) {
        setShowReceipts(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [showMenu, showPicker, showReceipts]);

  const accent = roleAccent(message.sender.role);
  const name = message.sender.name || message.sender.email.split("@")[0];
  // Read receipts: everyone else in the team who has read (exclude the sender).
  const readers = message.receipts.filter((r) => r.userId !== message.senderId);
  const readByAll = memberCount > 1 && readers.length >= memberCount - 1;

  if (message.deleted) {
    return (
      <div ref={rootRef} data-msg-id={message.id} className={`flex ${isOwn ? "justify-end" : "justify-start"} px-3 py-1`}>
        <div className="px-3 py-2 rounded-2xl bg-surface-container text-text-secondary text-sm italic flex items-center gap-1.5">
          <span className="material-symbols-outlined text-base">block</span>
          This message was deleted
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-msg-id={message.id}
      className={`group flex gap-2 px-3 py-1.5 rounded-lg transition-colors duration-500 ${
        isOwn ? "flex-row-reverse" : "flex-row"
      } ${highlight ? "bg-primary/10" : ""}`}
    >
      {/* Avatar (others only) */}
      {!isOwn && (
        <div
          className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ring-2 ${accent.bg} ${accent.text} ${accent.ring}`}
          title={`${name} · ${message.sender.title || roleLabel(message.sender.role)}`}
        >
          {message.sender.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={message.sender.avatarUrl} alt={name} className="w-full h-full rounded-full object-cover" />
          ) : (
            name.charAt(0).toUpperCase()
          )}
        </div>
      )}

      <div className={`flex flex-col max-w-[75%] sm:max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}>
        {/* Sender name + role/office badge (others only) */}
        {!isOwn && (
          <div className="flex items-center gap-1.5 mb-0.5 px-1">
            <span className="text-xs font-semibold text-text-primary">{name}</span>
            <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${accent.bg} ${accent.text}`}>
              <span className="material-symbols-outlined text-[11px] leading-none">{roleIcon(message.sender.role)}</span>
              {message.sender.title || roleLabel(message.sender.role)}
            </span>
          </div>
        )}
        <MessageBubbleBody
          message={message}
          isOwn={isOwn}
          onReact={onReact}
          onCopy={onCopy}
          onDelete={onDelete}
          onReply={onReply}
          onJumpToReply={onJumpToReply}
          canDelete={canDelete}
          showPicker={showPicker}
          setShowPicker={setShowPicker}
          showMenu={showMenu}
          setShowMenu={setShowMenu}
          menuRef={menuRef}
        />

        {/* Reactions */}
        {message.reactions.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? "justify-end" : "justify-start"}`}>
            {message.reactions.map((r) => (
              <button
                key={r.emoji}
                onClick={() => onReact(r.emoji)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-surface-container-high border border-border-subtle text-xs hover:border-primary/50 transition-colors"
              >
                <span>{r.emoji}</span>
                <span className="text-text-secondary">{r.userIds.length}</span>
              </button>
            ))}
          </div>
        )}

        {/* Timestamp + read receipt */}
        <div className={`relative flex items-center gap-1 mt-0.5 px-1 text-[10px] text-text-secondary ${isOwn ? "flex-row-reverse" : ""}`} ref={receiptRef}>
          <span>{fmtTime(message.createdAt)}</span>
          {message.editedAt && <span className="italic">edited</span>}
          {/* Tag icon: shown when someone has replied to this message. Tap to
              jump to the reply (WhatsApp-style — the original sender is alerted). */}
          {!!repliedByCount && repliedByCount > 0 && (
            <button
              type="button"
              onClick={onJumpToReplies}
              className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline"
              title={`${repliedByCount} ${repliedByCount === 1 ? "reply" : "replies"} — tap to view`}
            >
              <span className="material-symbols-outlined text-[13px]">reply</span>
              {repliedByCount}
            </button>
          )}
          {isOwn && message.failed && (
            <span className="material-symbols-outlined text-[13px] text-error" title="Failed to send">
              error
            </span>
          )}
          {isOwn && message.pending && !message.failed && (
            <span className="material-symbols-outlined text-[13px] text-text-secondary animate-pulse" title="Sending…">
              schedule
            </span>
          )}
          {isOwn && !message.pending && !message.failed && (
            <button
              type="button"
              onClick={() => readers.length && setShowReceipts((v) => !v)}
              className={`material-symbols-outlined text-[13px] ${readByAll ? "text-primary" : "text-text-secondary"} ${readers.length ? "cursor-pointer" : "cursor-default"}`}
              title={readers.length ? "Seen by — tap for details" : "Sent"}
            >
              {readers.length ? "done_all" : "done"}
            </button>
          )}

          {/* Read-receipt viewer: who has seen this message, and when. */}
          {isOwn && showReceipts && readers.length > 0 && (
            <div className={`absolute bottom-full mb-1 z-30 w-56 rounded-lg bg-surface-container-high border border-border-subtle shadow-xl p-2 ${isOwn ? "right-0" : "left-0"}`}>
              <p className="text-[11px] font-semibold text-text-primary px-1 pb-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-[13px] text-primary">done_all</span>
                Seen by {readers.length}
              </p>
              <div className="max-h-40 overflow-y-auto flex flex-col gap-0.5">
                {readers
                  .slice()
                  .sort((a, b) => new Date(a.readAt).getTime() - new Date(b.readAt).getTime())
                  .map((r) => {
                    const mem = members?.get(r.userId);
                    const label = mem?.name || mem?.email?.split("@")[0] || "Member";
                    return (
                      <div key={r.userId} className="flex items-center justify-between gap-2 px-1 py-0.5">
                        <span className="text-[11px] text-text-primary truncate">{label}</span>
                        <span className="text-[10px] text-text-secondary shrink-0">{fmtTime(r.readAt)}</span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
