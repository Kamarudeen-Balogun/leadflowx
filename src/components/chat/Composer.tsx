"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { uploadChatFile, kindForFile, type UploadResult } from "@/lib/chat-upload";
import type { ChatAttachmentMeta, ChatReplyRef } from "@/hooks/useTeamChat";

/**
 * Chat composer: text + emoji insert, file/image/video attach, and hold-to-record
 * voice notes (MediaRecorder). Uploads go straight to R2 via the client helper;
 * on success we call onSend with the resulting attachment key + metadata.
 */

interface Props {
  onSend: (args: { body?: string; kind?: string; attachmentKey?: string; attachmentMeta?: ChatAttachmentMeta | null; replyToId?: string | null; replyTo?: ChatReplyRef | null }) => Promise<boolean>;
  onError: (msg: string) => void;
  uploadsEnabled: boolean;
  replyTo?: ChatReplyRef | null;
  onCancelReply?: () => void;
}

export function Composer({ onSend, onError, uploadsEnabled, replyTo, onCancelReply }: Props) {
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);

  // voice recording state
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recStartRef = useRef<number>(0);
  const recTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiWrapRef = useRef<HTMLDivElement>(null);

  // Close emoji popover on outside click
  useEffect(() => {
    if (!showEmoji) return;
    const onDoc = (e: MouseEvent) => {
      if (emojiWrapRef.current && !emojiWrapRef.current.contains(e.target as Node)) setShowEmoji(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [showEmoji]);

  // Auto-grow the textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }, [text]);

  // Focus the input when the user starts a reply.
  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  const sendText = useCallback(() => {
    const body = text.trim();
    if (!body) return;
    // Optimistic UX: clear the field instantly so the user can keep typing/
    // firing messages without waiting for the network round-trip.
    setText("");
    const reply = replyTo || null;
    onCancelReply?.();
    void onSend({ body, kind: "text", replyToId: reply?.id ?? null, replyTo: reply });
  }, [text, onSend, replyTo, onCancelReply]);

  const handleFiles = useCallback(
    async (files: FileList | null, kindOverride?: "image" | "video" | "file") => {
      if (!files || !files.length) return;
      if (!uploadsEnabled) {
        onError("File sharing isn't turned on for this workspace yet.");
        return;
      }
      const file = files[0];
      setUploadPct(0);
      const result: UploadResult | null = await uploadChatFile(file, {
        kindOverride: kindOverride && kindOverride !== "file" ? kindOverride : undefined,
        onProgress: setUploadPct,
        onError,
      });
      setUploadPct(null);
      if (result) {
        const reply = replyTo || null;
        onCancelReply?.();
        await onSend({
          body: text.trim() || undefined,
          kind: result.kind,
          attachmentKey: result.key,
          attachmentMeta: result.meta,
          replyToId: reply?.id ?? null,
          replyTo: reply,
        });
        setText("");
      }
    },
    [uploadsEnabled, onError, onSend, text, replyTo, onCancelReply]
  );

  // ── Voice recording (MediaRecorder) ──────────────────────────────────────
  const stopRecTimer = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
  };

  const startRecording = useCallback(async () => {
    if (!uploadsEnabled) {
      onError("Voice notes aren't turned on for this workspace yet.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("Your browser doesn't support voice recording.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationMs = Date.now() - recStartRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        // Discard sub-second taps.
        if (durationMs < 700) return;
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
        setUploadPct(0);
        const result = await uploadChatFile(file, {
          kindOverride: "voice",
          durationMs,
          onProgress: setUploadPct,
          onError,
        });
        setUploadPct(null);
        if (result) {
          await onSend({ kind: "voice", attachmentKey: result.key, attachmentMeta: result.meta });
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      recStartRef.current = Date.now();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      onError("Couldn't access your microphone. Check browser permissions.");
    }
  }, [uploadsEnabled, onError, onSend]);

  const stopRecording = useCallback(
    (cancel = false) => {
      stopRecTimer();
      setRecording(false);
      const recorder = recorderRef.current;
      if (!recorder) return;
      if (cancel) {
        chunksRef.current = [];
        recorder.onstop = () => recorder.stream.getTracks().forEach((t) => t.stop());
      }
      recorder.stop();
      recorderRef.current = null;
    },
    []
  );

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="border-t border-border-subtle bg-surface-container px-2 sm:px-4 py-2">
      {/* Reply preview: quoting a specific message (WhatsApp-style). */}
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-surface-container-high border-l-2 border-primary">
          <span className="material-symbols-outlined text-primary text-base">reply</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-primary">Replying to {replyTo.senderName}</p>
            <p className="text-[11px] text-text-secondary truncate">{replyTo.preview ?? "Message"}</p>
          </div>
          <button
            onClick={onCancelReply}
            className="w-7 h-7 shrink-0 flex items-center justify-center rounded-full text-text-secondary hover:text-error hover:bg-error/10"
            title="Cancel reply"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        </div>
      )}

      {uploadPct !== null && (
        <div className="mb-2 flex items-center gap-2 px-2">
          <div className="flex-1 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${uploadPct}%` }} />
          </div>
          <span className="text-[11px] text-text-secondary tabular-nums">{uploadPct}%</span>
        </div>
      )}

      {recording ? (
        <div className="flex items-center gap-3 px-2 py-2">
          <span className="w-2.5 h-2.5 rounded-full bg-error animate-pulse" />
          <span className="text-sm text-text-primary tabular-nums">{mmss(recSeconds)}</span>
          <span className="text-sm text-text-secondary flex-1">Recording voice note…</span>
          <button
            onClick={() => stopRecording(true)}
            className="px-3 py-1.5 rounded-lg text-sm text-text-secondary hover:text-error hover:bg-error/10"
          >
            Cancel
          </button>
          <button
            onClick={() => stopRecording(false)}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-primary text-white hover:opacity-90"
            title="Send voice note"
          >
            <span className="material-symbols-outlined">send</span>
          </button>
        </div>
      ) : (
        <div className="flex items-end gap-1.5">
          {/* Attach menu */}
          <div className="relative flex items-center gap-0.5 pb-1">
            <button
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.accept = "image/*,video/*";
                  fileInputRef.current.dataset.mode = "media";
                  fileInputRef.current.click();
                }
              }}
              className="w-9 h-9 flex items-center justify-center rounded-full text-text-secondary hover:text-primary hover:bg-surface-container-high transition-colors"
              title="Photo or video"
            >
              <span className="material-symbols-outlined">image</span>
            </button>
            <button
              onClick={() => {
                if (fileInputRef.current) {
                  fileInputRef.current.accept = "*/*";
                  fileInputRef.current.dataset.mode = "file";
                  fileInputRef.current.click();
                }
              }}
              className="w-9 h-9 flex items-center justify-center rounded-full text-text-secondary hover:text-primary hover:bg-surface-container-high transition-colors"
              title="Attach a document"
            >
              <span className="material-symbols-outlined">attach_file</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const mode = e.target.dataset.mode;
                const files = e.target.files;
                if (mode === "media" && files?.[0]) {
                  handleFiles(files, kindForFile(files[0]) === "video" ? "video" : "image");
                } else {
                  handleFiles(files, "file");
                }
                e.target.value = "";
              }}
            />
          </div>

          {/* Text field with emoji */}
          <div className="flex-1 relative flex items-end bg-surface-container-high rounded-2xl border border-border-subtle focus-within:border-primary/50 transition-colors">
            <div className="relative" ref={emojiWrapRef}>
              <button
                onClick={() => setShowEmoji(!showEmoji)}
                className="w-9 h-9 flex items-center justify-center rounded-full text-text-secondary hover:text-primary transition-colors"
                title="Emoji"
              >
                <span className="material-symbols-outlined">mood</span>
              </button>
              {showEmoji && (
                <div className="absolute bottom-full left-0 mb-2 z-30">
                  <EmojiPicker onPick={(e) => setText((t) => t + e)} onClose={() => setShowEmoji(false)} />
                </div>
              )}
            </div>
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendText();
                }
              }}
              rows={1}
              placeholder="Write a message…"
              className="flex-1 bg-transparent resize-none py-2.5 pr-3 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none max-h-[140px]"
            />
          </div>

          {/* Send OR record */}
          {text.trim() ? (
            <button
              onClick={sendText}
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-primary text-white hover:opacity-90 disabled:opacity-50 transition-opacity mb-0.5"
              title="Send"
            >
              <span className="material-symbols-outlined">send</span>
            </button>
          ) : (
            <button
              onClick={startRecording}
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-text-secondary hover:text-primary hover:bg-surface-container-high transition-colors mb-0.5"
              title="Record voice note"
            >
              <span className="material-symbols-outlined">mic</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
