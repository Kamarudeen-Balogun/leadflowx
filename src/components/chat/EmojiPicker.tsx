"use client";

import { useState } from "react";

/**
 * Lightweight, dependency-free emoji picker. A curated set grouped into a few
 * tabs — enough for chat reactions and inserts without pulling a heavy library.
 */

const EMOJI_GROUPS: { label: string; icon: string; emojis: string[] }[] = [
  {
    label: "Smileys",
    icon: "mood",
    emojis: ["😀", "😂", "🙂", "😉", "😊", "😍", "😘", "😎", "🤔", "😐", "😴", "😅", "😇", "🥳", "😭", "😤", "😡", "🥺", "😳", "🤯", "🤗", "🤩", "😌", "😬"],
  },
  {
    label: "Gestures",
    icon: "waving_hand",
    emojis: ["👍", "👎", "👏", "🙏", "🤝", "💪", "👌", "✌️", "🤞", "👋", "🙌", "👀", "🫡", "🤙", "☝️", "✋"],
  },
  {
    label: "Hearts",
    icon: "favorite",
    emojis: ["❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💯", "🔥", "✨", "⭐", "🎉", "🎊", "💥", "⚡"],
  },
  {
    label: "Work",
    icon: "work",
    emojis: ["✅", "❌", "📌", "📎", "📝", "📅", "📊", "📈", "💼", "🚀", "🎯", "💡", "⏰", "☕", "🏆", "🤑"],
  },
];

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "😮", "🙏"];

export function EmojiPicker({
  onPick,
  onClose,
  quickBar = false,
}: {
  onPick: (emoji: string) => void;
  onClose?: () => void;
  quickBar?: boolean;
}) {
  const [tab, setTab] = useState(0);

  // Compact horizontal bar of quick reactions (used on message hover).
  if (quickBar) {
    return (
      <div className="flex items-center gap-1 px-1.5 py-1 rounded-full bg-surface-container-high border border-border-subtle shadow-lg">
        {QUICK_REACTIONS.map((e) => (
          <button
            key={e}
            onClick={() => onPick(e)}
            className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-surface-container hover:scale-125 transition-transform text-base"
          >
            {e}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="w-64 rounded-xl bg-surface-container-high border border-border-subtle shadow-2xl overflow-hidden">
      <div className="flex border-b border-border-subtle">
        {EMOJI_GROUPS.map((g, i) => (
          <button
            key={g.label}
            onClick={() => setTab(i)}
            className={`flex-1 py-2 flex items-center justify-center transition-colors ${
              tab === i ? "text-primary bg-primary/10" : "text-text-secondary hover:text-text-primary"
            }`}
            title={g.label}
          >
            <span className="material-symbols-outlined text-lg">{g.icon}</span>
          </button>
        ))}
      </div>
      <div className="p-2 grid grid-cols-6 gap-1 max-h-48 overflow-y-auto">
        {EMOJI_GROUPS[tab].emojis.map((e) => (
          <button
            key={e}
            onClick={() => {
              onPick(e);
              onClose?.();
            }}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-container text-lg transition-colors"
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
