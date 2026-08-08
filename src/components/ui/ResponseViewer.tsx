"use client";

import { useState, useEffect } from "react";
import { Button } from "./Button";

interface Reply {
  id: string;
  fromEmail: string;
  fromName: string | null;
  subject: string | null;
  body: string;
  sentiment: string | null;
  confidence: number | null;
  summary: string | null;
  suggestedAction: string | null;
  urgency: string | null;
  keyPoints: string | null;
  analyzed: boolean;
  createdAt: string;
}

interface ResponseViewerProps {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  // When provided, each reply shows a "Draft reply" button. The parent handles
  // the AI draft + prefilling the send modal; it resolves when done so the
  // per-row spinner can clear.
  onDraftReply?: (reply: { id: string; body: string; subject: string | null }) => Promise<void> | void;
}

const sentimentColors: Record<string, string> = {
  positive: "bg-green-500/20 text-green-400 border-green-500/30",
  interested: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  asking_questions: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  neutral: "bg-gray-500/20 text-gray-400 border-gray-500/30",
  busy: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  not_interested: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  negative: "bg-red-500/20 text-red-400 border-red-500/30",
};

const urgencyColors: Record<string, string> = {
  high: "bg-red-500/20 text-red-400",
  medium: "bg-yellow-500/20 text-yellow-400",
  low: "bg-gray-500/20 text-gray-400",
};

export function ResponseViewer({ isOpen, onClose, leadId, onDraftReply }: ResponseViewerProps) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [draftingId, setDraftingId] = useState<string | null>(null);

  const fetchReplies = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/leads/${leadId}/replies`);
      if (res.ok) {
        const data = await res.json();
        setReplies(data);
      }
    } catch (err) {
      console.error("Failed to fetch replies:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && leadId) {
      fetchReplies();
    }
  }, [isOpen, leadId]);

  const analyzeReply = async (replyId: string) => {
    setAnalyzingId(replyId);
    try {
      const res = await fetch(`/api/email-webhook/analyze?replyId=${replyId}`);
      if (res.ok) {
        await fetchReplies();
      }
    } catch (err) {
      console.error("Failed to analyze reply:", err);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleDraftReply = async (reply: Reply) => {
    if (!onDraftReply) return;
    setDraftingId(reply.id);
    try {
      await onDraftReply({ id: reply.id, body: reply.body, subject: reply.subject });
    } finally {
      setDraftingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative glass-card w-full max-w-3xl max-h-[80vh] mx-4 border-border-subtle shadow-2xl animate-scale-in flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border-subtle">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/15 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">mail</span>
            </div>
            <div>
              <h3 className="text-base font-semibold">Email Responses</h3>
              <p className="text-xs text-text-secondary">{replies.length} {replies.length === 1 ? "reply" : "replies"} received</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : replies.length === 0 ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-4xl text-text-secondary/30 mb-3 block">mail_outline</span>
              <p className="text-sm text-text-secondary">No responses yet</p>
              <p className="text-xs text-text-secondary/60 mt-1">Responses will appear here when leads reply to your emails</p>
            </div>
          ) : (
            replies.map((reply) => (
              <div key={reply.id} className="rounded-lg border border-border-subtle bg-surface-container/30 p-4 space-y-3">
                {/* Reply header */}
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium">{reply.fromName || reply.fromEmail}</p>
                    <p className="text-xs text-text-secondary">{reply.fromEmail}</p>
                  </div>
                  <span className="text-xs text-text-secondary/60">
                    {new Date(reply.createdAt).toLocaleDateString()} {new Date(reply.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>

                {/* Subject */}
                {reply.subject && (
                  <p className="text-sm font-medium text-text-primary">Re: {reply.subject}</p>
                )}

                {/* Body */}
                <div className="text-sm text-text-secondary whitespace-pre-wrap bg-bg-deep/50 rounded p-3 max-h-32 overflow-y-auto">
                  {reply.body}
                </div>

                {/* Analysis */}
                {reply.analyzed ? (
                  <div className="space-y-2 pt-2 border-t border-border-subtle">
                    <div className="flex items-center gap-2 flex-wrap">
                      {reply.sentiment && (
                        <span className={`text-xs font-medium px-2 py-1 rounded border ${sentimentColors[reply.sentiment] || sentimentColors.neutral}`}>
                          {reply.sentiment.replace("_", " ")}
                        </span>
                      )}
                      {reply.urgency && (
                        <span className={`text-xs font-medium px-2 py-1 rounded ${urgencyColors[reply.urgency] || urgencyColors.low}`}>
                          {reply.urgency} urgency
                        </span>
                      )}
                      {reply.confidence !== null && (
                        <span className="text-xs text-text-secondary">{reply.confidence}% confidence</span>
                      )}
                    </div>

                    {reply.summary && (
                      <p className="text-xs text-text-secondary">
                        <span className="font-semibold text-text-primary">Summary:</span> {reply.summary}
                      </p>
                    )}

                    {reply.suggestedAction && (
                      <p className="text-xs text-text-secondary">
                        <span className="font-semibold text-text-primary">Suggested action:</span> {reply.suggestedAction.replace(/_/g, " ")}
                      </p>
                    )}

                    {reply.keyPoints && (
                      <div className="text-xs text-text-secondary">
                        <span className="font-semibold text-text-primary">Key points:</span>
                        <ul className="list-disc list-inside mt-1 space-y-0.5">
                          {JSON.parse(reply.keyPoints).map((point: string, i: number) => (
                            <li key={i}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-2 border-t border-border-subtle">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => analyzeReply(reply.id)}
                      disabled={analyzingId === reply.id}
                    >
                      <span className="material-symbols-outlined text-sm">
                        {analyzingId === reply.id ? "progress_activity" : "psychology"}
                      </span>
                      {analyzingId === reply.id ? "Analyzing..." : "Run Analysis"}
                    </Button>
                  </div>
                )}

                {/* Draft reply (AI) — prefills the send modal on the lead page */}
                {onDraftReply && (
                  <div className="pt-2 border-t border-border-subtle">
                    <Button
                      variant="ai"
                      size="sm"
                      onClick={() => handleDraftReply(reply)}
                      disabled={draftingId === reply.id}
                    >
                      <span className={`material-symbols-outlined text-sm ${draftingId === reply.id ? "animate-spin" : ""}`}>
                        {draftingId === reply.id ? "progress_activity" : "auto_awesome"}
                      </span>
                      {draftingId === reply.id ? "Drafting..." : "Draft reply"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}