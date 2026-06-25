"use client";

import React, { useState } from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Toast } from "@/components/ui/Toast";
import { leads } from "@/lib/mock-data";

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolved = React.use(params);
  const lead = leads.find((l) => l.id === resolved.id);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ title: lead?.title ?? "", phone: lead?.phone ?? "", email: lead?.email ?? "" });
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [approved, setApproved] = useState(false);

  if (!lead) {
    return (
      <div className="max-w-7xl mx-auto text-center py-20 animate-fade-in">
        <span className="material-symbols-outlined text-6xl text-text-secondary/30 mb-4 block">search_off</span>
        <h1 className="text-headline-lg font-bold mb-2">Lead Not Found</h1>
        <p className="text-text-secondary mb-4">This lead doesn&apos;t exist or has been removed.</p>
        <Link href="/pipeline" className="text-primary hover:text-primary-light transition-colors">← Back to Pipeline</Link>
      </div>
    );
  }

  const handleSaveEdit = () => {
    setIsEditing(false);
    setToast({ message: "Lead details updated successfully", icon: "check_circle", variant: "success" });
  };

  const handleApproveDraft = () => {
    setApproved(true);
    setToast({ message: "AI draft approved — sending to " + lead.email, icon: "send", variant: "ai" });
  };

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all";

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-8 animate-fade-in">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Back Navigation & Actions */}
      <div className="flex justify-between items-center">
        <Link href="/pipeline" className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors text-sm">
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to Pipeline
        </Link>
        <div className="flex gap-3">
          {isEditing ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(false)}>
                <span className="material-symbols-outlined text-sm">close</span>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                <span className="material-symbols-outlined text-sm">save</span>
                Save Changes
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)}>
                <span className="material-symbols-outlined text-sm">edit</span>
                Edit
              </Button>
              <Button variant="primary" size="sm" onClick={handleApproveDraft} disabled={approved}>
                <span className="material-symbols-outlined text-sm">{approved ? "check_circle" : "robot_2"}</span>
                {approved ? "Draft Approved" : "Approve AI Draft"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Profile Header */}
      <div className="glass-card rounded-xl p-5 flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-3xl font-bold shrink-0 relative z-10 border-2 border-border-subtle">
          {lead.initials}
        </div>
        <div className="flex-1 flex flex-col items-center sm:items-start text-center sm:text-left z-10 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-2">
            <h1 className="text-headline-xl font-bold text-text-primary">{lead.name}</h1>
            {lead.intentScore >= 80 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1 w-max">
                <span className="material-symbols-outlined text-sm">bolt</span>
                High Intent
              </span>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-6 text-text-secondary text-sm mb-4">
            <span className="flex items-center justify-center sm:justify-start gap-1.5">
              <span className="material-symbols-outlined text-sm">work</span>
              {isEditing ? (
                <input value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                  className="bg-transparent border-b border-primary-container text-text-primary focus:outline-none w-48" />
              ) : lead.title}
            </span>
            <span className="hidden sm:inline text-border-subtle">•</span>
            <span className="flex items-center justify-center sm:justify-start gap-1.5 text-text-primary font-medium">
              <span className="material-symbols-outlined text-sm">apartment</span>
              {lead.company}
            </span>
            <span className="hidden sm:inline text-border-subtle">•</span>
            <span className="flex items-center justify-center sm:justify-start gap-1.5">
              <span className="material-symbols-outlined text-sm">location_on</span>
              {lead.location}
            </span>
          </div>
          <div className="flex gap-4 mt-auto pt-4 border-t border-border-subtle w-full">
            <div className="flex-1 flex flex-col">
              <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold mb-1">Lead Score</span>
              <span className="text-xl font-bold text-emerald-400">{lead.intentScore}/100</span>
            </div>
            <div className="flex-1 flex flex-col border-l border-border-subtle pl-4">
              <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold mb-1">Last Active</span>
              <span className="text-sm text-text-primary">{lead.lastActive}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {/* Contact Info */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">contact_page</span>
              Contact Info
            </h3>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Email Address</span>
                <div className="flex items-center justify-between bg-bg-deep rounded-lg px-3 py-2 border border-border-subtle">
                  {isEditing ? (
                    <input value={editData.email} onChange={(e) => setEditData({ ...editData, email: e.target.value })} className={inputClass + " border-none p-0 bg-transparent"} />
                  ) : (
                    <span className="text-sm text-text-primary truncate">{lead.email}</span>
                  )}
                  <button className="text-text-secondary hover:text-primary transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-sm">content_copy</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Phone Number</span>
                <div className="flex items-center justify-between bg-bg-deep rounded-lg px-3 py-2 border border-border-subtle">
                  {isEditing ? (
                    <input value={editData.phone} onChange={(e) => setEditData({ ...editData, phone: e.target.value })} className={inputClass + " border-none p-0 bg-transparent"} />
                  ) : (
                    <span className="text-sm text-text-primary">{lead.phone}</span>
                  )}
                  <button className="text-text-secondary hover:text-primary transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-sm">content_copy</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Social</span>
                <div className="flex gap-2 mt-1">
                  <a className="p-2 rounded-lg bg-bg-deep border border-border-subtle text-text-secondary hover:text-primary hover:border-primary transition-all" href="#">
                    <span className="material-symbols-outlined">link</span>
                  </a>
                  <a className="p-2 rounded-lg bg-bg-deep border border-border-subtle text-text-secondary hover:text-primary hover:border-primary transition-all" href="#">
                    <span className="material-symbols-outlined">public</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Firmographics */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">domain</span>
              Firmographics
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Company", value: lead.company },
                { label: "Industry", value: lead.industry },
                { label: "Company Size", value: lead.companySize },
                { label: "Revenue", value: lead.revenue },
              ].map((item) => (
                <div key={item.label} className="flex flex-col gap-1">
                  <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">{item.label}</span>
                  <span className="text-sm text-text-primary">{item.value}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 pt-4 border-t border-border-subtle">
              <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold block mb-3">Tech Stack (Identified)</span>
              <div className="flex flex-wrap gap-2">
                {lead.techStack.map((tech) => (
                  <span key={tech} className="px-2 py-1 rounded bg-bg-deep border border-border-subtle text-text-primary text-xs font-medium">{tech}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* AI Context Summary */}
          {lead.aiContextSummary ? (
            <div className="ai-insight-card rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-20 pointer-events-none">
                <span className="material-symbols-outlined text-6xl text-secondary">neurology</span>
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary">auto_awesome</span>
                    AI Context Summary
                  </h3>
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-secondary/20 text-secondary-light border border-secondary/30">Live Analysis</span>
                </div>
                <p className="text-base text-text-primary leading-relaxed bg-bg-deep/40 p-4 rounded-lg border border-secondary/20 backdrop-blur-sm">
                  {lead.aiContextSummary}
                </p>
                {lead.aiSignals && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {lead.aiSignals.map((signal) => (
                      <StatusBadge key={signal} label={signal} color="purple" />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="ai-insight-card rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-secondary animate-spin-slow">psychology</span>
                <h3 className="text-lg font-semibold">AI Analysis In Progress</h3>
              </div>
              <p className="text-sm text-text-secondary">Our agents are currently enriching this lead&apos;s profile. Check back shortly.</p>
              <div className="mt-3 h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-secondary to-primary h-full rounded-full w-[65%] animate-shimmer" />
              </div>
            </div>
          )}

          {/* Suggested Outreach */}
          <div className="glass-card rounded-xl flex flex-col" id="outreach">
            <div className="p-5 border-b border-border-subtle flex justify-between items-center bg-bg-deep/30 rounded-t-xl">
              <h3 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">mark_email_unread</span>
                Suggested Outreach
              </h3>
              <div className="flex gap-2">
                <button className="p-1.5 rounded-lg hover:bg-surface-container text-text-secondary hover:text-primary transition-colors cursor-pointer" title="Regenerate">
                  <span className="material-symbols-outlined text-sm">refresh</span>
                </button>
                <button className="p-1.5 rounded-lg hover:bg-surface-container text-text-secondary hover:text-primary transition-colors cursor-pointer" title="Settings">
                  <span className="material-symbols-outlined text-sm">tune</span>
                </button>
              </div>
            </div>
            {lead.outreachSubject && lead.outreachBody ? (
              <>
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Subject</label>
                    <input type="text" defaultValue={lead.outreachSubject}
                      className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary focus:border-secondary transition-all" />
                  </div>
                  <div className="flex flex-col gap-1.5 flex-1">
                    <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Message Body</label>
                    <textarea defaultValue={lead.outreachBody} rows={8}
                      className="w-full flex-1 min-h-[200px] bg-bg-deep border border-border-subtle rounded-lg px-3 py-3 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary focus:border-secondary transition-all resize-none leading-relaxed" />
                  </div>
                </div>
                <div className="p-4 border-t border-border-subtle bg-bg-deep/30 rounded-b-xl flex justify-between items-center">
                  <div className="flex items-center gap-2 text-text-secondary text-xs">
                    <span className="material-symbols-outlined text-sm text-secondary">psychiatry</span>
                    Agent drafted • {lead.outreachConfidence}% Confidence
                  </div>
                  <div className="flex gap-3">
                    <Button variant="secondary" size="sm">Discard</Button>
                    <Button variant="ai" size="sm" onClick={() => setToast({ message: "Email sent to " + lead.email, icon: "send", variant: "ai" })}>
                      <span className="material-symbols-outlined text-sm">send</span>
                      Send Email
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-5 flex-1 flex items-center justify-center">
                <div className="text-center">
                  <span className="material-symbols-outlined text-4xl text-text-secondary/30 mb-2 block">draft</span>
                  <p className="text-sm text-text-secondary">No outreach draft yet. The Outreach Drafter agent will generate one once enrichment completes.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
