"use client";

import { useState, useEffect } from "react";
import { Button } from "./Button";
import { Toast } from "./Toast";

interface ReachOutModalProps {
  lead: any;
  onClose: () => void;
  onSent: () => void;
}

export function ReachOutModal({ lead, onClose, onSent }: ReachOutModalProps) {
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [prompt, setPrompt] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("professional");
  const [selectedAccount, setSelectedAccount] = useState("");
  const [accounts, setAccounts] = useState<any[]>([]);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  const styles = [
    { id: "professional", name: "Professional", color: "#3B82F6" },
    { id: "minimal", name: "Minimal", color: "#6B7280" },
    { id: "bold", name: "Bold", color: "#EF4444" },
    { id: "elegant", name: "Elegant", color: "#8B5CF6" },
    { id: "friendly", name: "Friendly", color: "#10B981" },
  ];

  useEffect(() => {
    fetch("/api/email-accounts")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const accts = Array.isArray(data) ? data : [];
        setAccounts(accts);
        if (accts.length > 0) setSelectedAccount(accts[0].id);
      })
      .catch(() => {});
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setToast({ message: "Please enter a prompt", icon: "info", variant: "info" });
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/agents/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: lead.id,
          customPrompt: prompt,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate");

      const data = await res.json();
      setSubject(data.subject || "");
      setBody(data.body || "");
      setToast({ message: "Email generated!", icon: "auto_awesome", variant: "ai" });
    } catch (err) {
      setToast({ message: "Failed to generate email", icon: "error", variant: "info" });
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      setToast({ message: "Subject and body are required", icon: "error", variant: "info" });
      return;
    }
    if (!selectedAccount) {
      setToast({ message: "Please select an email account", icon: "error", variant: "info" });
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/sequence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateStyle: selectedStyle,
          emailAccountId: selectedAccount,
          intervalValue: 0,
          intervalUnit: "days",
          useAI: false,
          customEmails: [{ step: 1, subject, body }],
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to send");
      }

      setToast({ message: "Email sent successfully!", icon: "send", variant: "success" });
      setTimeout(onSent, 1500);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to send email", icon: "error", variant: "info" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      <div className="relative glass-card w-full max-w-2xl p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold">
              {lead.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
            </div>
            <div>
              <h2 className="text-lg font-semibold">Reach Out — {lead.name}</h2>
              <p className="text-xs text-text-secondary">{lead.company} • Intent: {lead.intentScore}/100</p>
            </div>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* AI Prompt Section */}
        <div className="mb-4">
          <label className="text-xs text-text-secondary font-semibold mb-2 block">AI Email Generator (Optional)</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Follow up about our last conversation, schedule a demo..."
              className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
            />
            <Button variant="ai" size="sm" onClick={handleGenerate} disabled={generating}>
              <span className={`material-symbols-outlined text-sm ${generating ? "animate-spin" : ""}`}>
                {generating ? "progress_activity" : "auto_awesome"}
              </span>
              {generating ? "Generating..." : "Generate"}
            </Button>
          </div>
        </div>

        {/* Subject */}
        <div className="mb-4">
          <label className="text-xs text-text-secondary font-semibold mb-2 block">Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject..."
            className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
          />
        </div>

        {/* Body */}
        <div className="mb-4">
          <label className="text-xs text-text-secondary font-semibold mb-2 block">Message Body</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your email here..."
            rows={8}
            className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-3 text-sm text-text-primary focus:outline-none focus:border-primary-container resize-none leading-relaxed min-h-[200px]"
          />
        </div>

        {/* Style Selection */}
        <div className="mb-4">
          <label className="text-xs text-text-secondary font-semibold mb-2 block">Email Style</label>
          <div className="grid grid-cols-5 gap-2">
            {styles.map((style) => (
              <button
                key={style.id}
                onClick={() => setSelectedStyle(style.id)}
                className={`p-2 rounded-lg border-2 transition-all text-center ${
                  selectedStyle === style.id ? "border-primary bg-primary/10" : "border-border-subtle hover:border-text-secondary/40"
                }`}
              >
                <div className="w-4 h-4 rounded-full mx-auto mb-1" style={{ background: style.color }} />
                <span className="text-[10px] font-medium">{style.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Account Selection */}
        {accounts.length > 0 && (
          <div className="mb-4">
            <label className="text-xs text-text-secondary font-semibold mb-2 block">Send From</label>
            <select
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
            >
              {accounts.map((acct) => (
                <option key={acct.id} value={acct.id}>
                  {acct.email} ({acct.provider})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={sending}>Cancel</Button>
          <Button variant="ai" className="flex-1 justify-center" onClick={handleSend} disabled={sending}>
            <span className={`material-symbols-outlined text-base ${sending ? "animate-spin" : ""}`}>
              {sending ? "progress_activity" : "send"}
            </span>
            {sending ? "Sending..." : "Send Email"}
          </Button>
        </div>
      </div>
    </div>
  );
}
