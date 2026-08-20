"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { ResponseViewer } from "@/components/ui/ResponseViewer";
import { ReachOutModal } from "@/components/ui/ReachOutModal";
import { EmailPreviewModal } from "@/components/ui/EmailPreviewModal";
import { ScheduleMeetingModal } from "@/components/ui/ScheduleMeetingModal";
import { readJson, errorMessage as friendlyError } from "@/lib/http";

interface LeadData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  title: string | null;
  company: string | null;
  location: string | null;
  linkedin: string | null;
  source: string;
  pipelineStage: string;
  intentScore: number;
  aiContextSummary: string | null;
  aiSignals: string[];
  outreachSubject: string | null;
  outreachBody: string | null;
  outreachConfidence: number | null;
  aiProcessing: boolean;
  lastActive: string | null;
  createdAt: string;
  techStack: string[];
  industry: string | null;
  companySize: string | null;
  revenue: string | null;
  bio: string | null;
  notes: string | null;
  interests: string | null;
  companyWebsite: string | null;
  earnings: number | null;
  organization: {
    id: string;
    name: string;
    industry: string | null;
    companySize: string | null;
    revenue: string | null;
    techStack: string;
  } | null;
  events: any[];
  agentActions: any[];
}

interface SequenceEmail {
  id: string;
  stepNumber: number;
  subject: string;
  body: string;
  status: "draft" | "scheduled" | "ready" | "sent" | "cancelled" | "failed" | "skipped" | "sending";
  scheduledDate: string;
  conditionType: string | null;
  conditionParentStep: number | null;
  variantOf: string | null;
  sendWeight: number;
}

interface SequenceData {
  id: string;
  status: "draft" | "active" | "completed" | "cancelled";
  templateStyle: string | null;
  intervalValue: number | null;
  intervalUnit: string | null;
  senderName: string | null;
  senderTitle: string | null;
  senderCompany: string | null;
  emailAccountId: string | null;
  businessHoursOnly: boolean;
  timezone: string;
  emails: SequenceEmail[];
}

interface EmailAccount {
  id: string;
  email: string;
  provider: string;
}

import { TEMPLATE_STYLES as EMAIL_TEMPLATE_STYLES } from "@/lib/email-styles";

// Derive the style picker from the single source of truth in email-styles so the
// leads page never drifts from the styles actually rendered at send time. The
// swatch uses the style's accent colour.
const TEMPLATE_STYLES = Object.entries(EMAIL_TEMPLATE_STYLES).map(([value, s]) => ({
  value,
  name: s.name,
  color: s.colors.accent,
}));

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// Pull a template's custom color set (only 6-digit hex / gradient-safe values
// are stored; null when the template isn't "custom"). Returns null when empty so
// the composer can distinguish "no custom colors" from an all-undefined set.
function customColorsFromTemplate(t: {
  style?: string;
  custom_header?: string | null;
  custom_accent?: string | null;
  custom_bg?: string | null;
  custom_text?: string | null;
  custom_button?: string | null;
}): { header?: string; accent?: string; bg?: string; text?: string; button?: string } | null {
  if (t.style !== "custom") return null;
  const cc = {
    header: t.custom_header || undefined,
    accent: t.custom_accent || undefined,
    bg: t.custom_bg || undefined,
    text: t.custom_text || undefined,
    button: t.custom_button || undefined,
  };
  return Object.values(cc).some(Boolean) ? cc : null;
}

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolved = React.use(params);
  const router = useRouter();
  const [lead, setLead] = useState<LeadData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    title: "", phone: "", email: "", company: "", location: "",
    linkedin: "", companySize: "", revenue: "", industry: "",
    bio: "", notes: "", interests: "", companyWebsite: "",
  });
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeOutcome, setCloseOutcome] = useState<"won" | "lost" | null>(null);
  const [closeEarnings, setCloseEarnings] = useState<string>("");
  const [isClosing, setIsClosing] = useState(false);
  const [leadClosed, setLeadClosed] = useState(false);
  const [closedOutcome, setClosedOutcome] = useState<"won" | "lost" | null>(null);
  const [closedEarnings, setClosedEarnings] = useState<number | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showResponses, setShowResponses] = useState(false);
  const [showEngageModal, setShowEngageModal] = useState(false);
  const [showReachOutModal, setShowReachOutModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState("professional");
  // Custom color set carried from a "custom"-styled template through to the send
  // payload, so the email goes out exactly as the author designed it.
  const [selectedCustomColors, setSelectedCustomColors] = useState<{
    header?: string; accent?: string; bg?: string; text?: string; button?: string;
  } | null>(null);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Derived state - draft is approved if lead is in READY_FOR_HUMAN stage
  const isDraftApproved = lead?.pipelineStage === "READY_FOR_HUMAN";

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    }
  };
  const [isDeleting, setIsDeleting] = useState(false);
  const [sequence, setSequence] = useState<SequenceData | null>(null);
  const [sequenceLoading, setSequenceLoading] = useState(false);

  // Outreach editing state
  const [outreachEditSubject, setOutreachEditSubject] = useState("");
  const [outreachEditBody, setOutreachEditBody] = useState("");
  const [savingOutreach, setSavingOutreach] = useState(false);
  const [outreachSent, setOutreachSent] = useState(false);
  const [regeneratingOutreach, setRegeneratingOutreach] = useState(false);
  const [researching, setResearching] = useState(false);

  // AI "next best action" suggestion (Phase 5) — fetched on demand.
  const [nextAction, setNextAction] = useState<{ action: string; reason: string } | null>(null);
  const [nextActionLoading, setNextActionLoading] = useState(false);

  // Interval editing state
  const [editingInterval, setEditingInterval] = useState(false);
  const [editIntervalValue, setEditIntervalValue] = useState<number>(5);
  const [editIntervalUnit, setEditIntervalUnit] = useState<string>("minutes");
  const [savingInterval, setSavingInterval] = useState(false);

  // Send mode state
  const [sendMode, setSendMode] = useState<string>("automated");

  // Sequence builder state
  const [builderStyle, setBuilderStyle] = useState<string>("professional");
  const [builderIntervalValue, setBuilderIntervalValue] = useState<number>(5);
  const [builderIntervalUnit, setBuilderIntervalUnit] = useState<string>("minutes");
  const [builderEmailAccountId, setBuilderEmailAccountId] = useState<string>("");
  const [builderSenderName, setBuilderSenderName] = useState<string>("");
  const [builderSenderTitle, setBuilderSenderTitle] = useState<string>("");
  const [builderSenderCompany, setBuilderSenderCompany] = useState<string>("");
  const [builderStepCount, setBuilderStepCount] = useState<number>(5);
  const [builderBizHours, setBuilderBizHours] = useState<boolean>(false);
  const [builderTimezone, setBuilderTimezone] = useState<string>("UTC");
  const [emailAccounts, setEmailAccounts] = useState<EmailAccount[]>([]);
  const [emailAccountsLoading, setEmailAccountsLoading] = useState(false);

  // Sequence draft editing state
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState<string>("");
  const [editBody, setEditBody] = useState<string>("");
  const [savingEmailId, setSavingEmailId] = useState<string | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showCancelSequenceModal, setShowCancelSequenceModal] = useState(false);
  const [showPreviewEmail, setShowPreviewEmail] = useState<number | null>(null);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState(false);
  const [previewEmailData, setPreviewEmailData] = useState<{ subject: string; body: string; style: string } | null>(null);
  const [editConditionType, setEditConditionType] = useState<string>("");
  const [editConditionParentStep, setEditConditionParentStep] = useState<number>(1);

  // Saved email templates (Settings → Templates) available to prefill the composer
  const [savedTemplates, setSavedTemplates] = useState<{
    id: string;
    template_name: string;
    subject: string;
    body: string;
    style?: string;
    is_default?: boolean;
    custom_header?: string | null;
    custom_accent?: string | null;
    custom_bg?: string | null;
    custom_text?: string | null;
    custom_button?: string | null;
  }[]>([]);

  const fetchLead = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/leads/${resolved.id}`);
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch lead");
      const data = await res.json();
      setLead(data);
      // Set closed state from pipeline stage
      const isClosed = data.pipelineStage === "CLOSED_WON" || data.pipelineStage === "CLOSED_LOST";
      setLeadClosed(isClosed);
      setClosedOutcome(data.pipelineStage === "CLOSED_WON" ? "won" : data.pipelineStage === "CLOSED_LOST" ? "lost" : null);
      setClosedEarnings(data.earnings ?? null);
      setOutreachEditSubject(data.outreachSubject || "");
      setOutreachEditBody(data.outreachBody || "");
      setEditData({
        title: data.title ?? "",
        phone: data.phone ?? "",
        email: data.email ?? "",
        company: data.company ?? "",
        location: data.location ?? "",
        linkedin: data.linkedin ?? "",
        companySize: data.companySize ?? "",
        revenue: data.revenue ?? "",
        industry: data.industry ?? "",
        bio: data.bio ?? "",
        notes: data.notes ?? "",
        interests: data.interests ?? "",
        companyWebsite: data.companyWebsite ?? "",
      });
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [resolved.id]);

  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  useEffect(() => {
    // Load the org's saved email templates so the composer can prefill from them.
    // If one is marked default, quietly select its style/colors so a new send
    // uses it without the user having to pick (composer body stays untouched).
    (async () => {
      try {
        const res = await fetch("/api/email-templates");
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data.templates) ? data.templates : [];
          setSavedTemplates(list);
          const def = list.find((t: any) => t.is_default);
          if (def) {
            if (def.style) setSelectedStyle(def.style);
            setSelectedCustomColors(customColorsFromTemplate(def));
          }
        }
      } catch {
        // Templates are optional; the composer works without them
      }
    })();
  }, []);

  // Prefill the outreach composer from a saved template. Tokens like
  // {{firstName}} are left intact here and substituted server-side at send time.
  const applyTemplate = (templateId: string) => {
    const tpl = savedTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setOutreachEditSubject(tpl.subject);
    setOutreachEditBody(tpl.body);
    // Carry the template's saved style + custom color set through to the send
    // path so the email goes out in the style the author designed and previewed.
    if (tpl.style) setSelectedStyle(tpl.style);
    setSelectedCustomColors(customColorsFromTemplate(tpl));
    setLead((prev) => (prev ? { ...prev, outreachSubject: tpl.subject, outreachBody: tpl.body } : prev));
    setOutreachSent(false);
    setToast({ message: `Loaded template "${tpl.template_name}"`, icon: "format_paint", variant: "success" });
  };

  // AI: suggest the single best next action for this lead (Phase 5).
  const fetchNextAction = useCallback(async () => {
    setNextActionLoading(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/next-action`, { method: "POST" });
      if (!res.ok) {
        setToast({ message: await friendlyError(res), icon: "error", variant: "info" });
        return;
      }
      const data = await readJson<{ action: string; reason: string }>(res);
      if (data?.action) {
        setNextAction({ action: data.action, reason: data.reason });
      }
    } catch {
      setToast({ message: "Couldn't suggest a next action", icon: "error", variant: "info" });
    } finally {
      setNextActionLoading(false);
    }
  }, [resolved.id]);

  // AI: draft a reply to an inbound message, then open the send modal prefilled
  // with the draft (reuses the same outreachSubject/outreachBody send path).
  const handleDraftReply = async (reply: { id: string; body: string; subject: string | null }) => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}/draft-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: reply.body, subject: reply.subject || undefined }),
      });
      if (!res.ok) {
        setToast({ message: await friendlyError(res), icon: "error", variant: "info" });
        return;
      }
      const data = await readJson<{ subject: string; body: string }>(res);
      if (data?.body) {
        setOutreachEditSubject(data.subject);
        setOutreachEditBody(data.body);
        setLead((prev) => (prev ? { ...prev, outreachSubject: data.subject, outreachBody: data.body } : prev));
        setOutreachSent(false);
        setShowResponses(false);
        setShowEngageModal(true);
        setToast({ message: "Reply drafted — review and send", icon: "auto_awesome", variant: "ai" });
      }
    } catch {
      setToast({ message: "Couldn't draft a reply", icon: "error", variant: "info" });
    }
  };

  const fetchSequence = useCallback(async () => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`);
      if (res.ok) {
        const data = await res.json();
        const raw = Array.isArray(data) ? data : (data.emails || []);
        if (raw.length > 0) {
          const emails = raw.map((e: any) => ({
            id: e.id,
            stepNumber: e.step ?? e.stepNumber,
            subject: e.subject,
            body: e.body,
            status: e.status,
            scheduledDate: e.scheduledAt ?? e.scheduledDate,
            conditionType: e.conditionType ?? null,
            conditionParentStep: e.conditionParentStep ?? null,
            variantOf: e.variantOf ?? null,
            sendWeight: e.sendWeight ?? 100,
          }));
          setSequence({
            id: data.id ?? "sequence",
            status: data.status ?? "active",
            templateStyle: data.templateStyle ?? null,
            intervalValue: data.intervalValue ?? null,
            intervalUnit: data.intervalUnit ?? null,
            senderName: data.senderName ?? null,
            senderTitle: data.senderTitle ?? null,
            senderCompany: data.senderCompany ?? null,
            emailAccountId: data.emailAccountId ?? null,
            businessHoursOnly: data.businessHoursOnly ?? false,
            timezone: data.timezone ?? "UTC",
            emails,
          });
        }
      }
    } catch {
      // No sequence yet
    }
  }, [resolved.id]);

  const fetchEmailAccounts = useCallback(async () => {
    try {
      setEmailAccountsLoading(true);
      const res = await fetch("/api/email-accounts");
      if (res.ok) {
        const data = await res.json();
        const accounts: EmailAccount[] = Array.isArray(data) ? data : (data.accounts || []);
        setEmailAccounts(accounts);
        setBuilderEmailAccountId((prev) => prev || (accounts.length > 0 ? accounts[0].id : ""));
      }
    } catch {
      // No email accounts available
    } finally {
      setEmailAccountsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSequence();
  }, [fetchSequence]);

  useEffect(() => {
    fetchEmailAccounts();
  }, [fetchEmailAccounts]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center py-32 animate-fade-in">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-text-secondary text-sm">Loading lead...</p>
        </div>
      </div>
    );
  }

  if (notFound || !lead) {
    return (
      <div className="max-w-7xl mx-auto text-center py-20 animate-fade-in">
        <span className="material-symbols-outlined text-6xl text-text-secondary/30 mb-4 block">search_off</span>
        <h1 className="text-headline-lg font-bold mb-2">Lead Not Found</h1>
        <p className="text-text-secondary mb-4">This lead doesn&apos;t exist or has been removed.</p>
        <Link href="/pipeline" className="text-primary hover:text-primary-light transition-colors">&larr; Back to Pipeline</Link>
      </div>
    );
  }

  const initials = getInitials(lead.name);
  const org = lead.organization;

  const handleSaveEdit = async () => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editData),
      });
      if (!res.ok) {
        throw new Error(await friendlyError(res, `Failed to save: ${res.status}`));
      }
      const updated = await readJson<LeadData>(res);
      setLead(updated);
      setIsEditing(false);
      setToast({ message: "Lead details updated successfully", icon: "check_circle", variant: "success" });
    } catch (err: any) {
      console.error("Save failed:", err);
      setToast({ message: err.message || "Failed to save lead details", icon: "error", variant: "info" });
    }
  };

  const handleApproveDraft = async () => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pipelineStage: "READY_FOR_HUMAN" }),
      });
      if (!res.ok) throw new Error("Failed to update");
      const updated = await res.json();
      setLead(updated);
      setToast({ message: "Draft approved — lead moved to Ready for Human", icon: "check_circle", variant: "success" });
    } catch {
      setToast({ message: "Failed to approve draft", icon: "error", variant: "info" });
    }
  };

  const handleSendEmail = async () => {
    // Ensure email accounts are loaded before opening modal
    if (emailAccounts.length === 0) {
      try {
        const res = await fetch("/api/email-accounts");
        if (res.ok) {
          const data = await res.json();
          const accts = Array.isArray(data) ? data : [];
          setEmailAccounts(accts);
          if (accts.length > 0) {
            setSelectedAccount(accts[0].id);
          }
        }
      } catch {
        // silently fail — modal will show empty state
      }
    } else if (!selectedAccount && emailAccounts.length > 0) {
      setSelectedAccount(emailAccounts[0].id);
    }
    setShowEngageModal(true);
  };

  const confirmSendEmail = async () => {
    if (emailAccounts.length === 0) {
      setToast({ message: "No email accounts configured. Add one in Email Setup.", icon: "error", variant: "info" });
      return;
    }
    if (!selectedAccount) {
      setToast({ message: "Please select an email account", icon: "error", variant: "info" });
      return;
    }

    setSendingEmail(true);
    try {
      // Build HTML body from the outreach draft
      const htmlBody = lead.outreachBody
        ? `<p>${lead.outreachBody.replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>`
        : "";

      const res = await fetch(`/api/leads/${resolved.id}/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: lead.outreachSubject || "Outreach",
          htmlBody,
          emailAccountId: selectedAccount,
          templateStyle: selectedStyle,
          ...(selectedCustomColors ? { customColors: selectedCustomColors } : {}),
        }),
      });

      if (!res.ok) {
        throw new Error(await friendlyError(res, "Failed to send email"));
      }

      setToast({ message: `Email sent to ${lead.email}`, icon: "send", variant: "success" });
      setShowEngageModal(false);
      setOutreachSent(true);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to send email", icon: "error", variant: "info" });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSaveOutreach = async () => {
    setSavingOutreach(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outreachSubject: outreachEditSubject,
          outreachBody: outreachEditBody,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setToast({ message: "Outreach draft saved", icon: "check_circle", variant: "success" });
    } catch (err) {
      setToast({ message: "Failed to save outreach", icon: "error", variant: "info" });
    } finally {
      setSavingOutreach(false);
    }
  };

  const handleRegenerateOutreach = async () => {
    setRegeneratingOutreach(true);
    try {
      const res = await fetch("/api/agents/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: resolved.id }),
      });
      if (!res.ok) throw new Error("Failed to regenerate");
      const data = await res.json();
      setOutreachEditSubject(data.subject || "");
      setOutreachEditBody(data.body || "");
      setOutreachSent(false);
      // Refresh lead data
      const leadRes = await fetch(`/api/leads/${resolved.id}`);
      if (leadRes.ok) {
        const leadData = await leadRes.json();
        setLead(leadData);
      }
      setToast({ message: "Outreach regenerated", icon: "auto_awesome", variant: "ai" });
    } catch (err) {
      setToast({ message: "Failed to regenerate outreach", icon: "error", variant: "info" });
    } finally {
      setRegeneratingOutreach(false);
    }
  };

  // Deep Research: synchronously enrich this lead (crawl + AI analysis). The
  // enrich route already returns a friendly, classified `error` for every
  // failure mode (402 out-of-credits, 429 rate-limit, 502 AI error, 400), so we
  // surface that message directly and never show a raw provider blob.
  const handleDeepResearch = async () => {
    setResearching(true);
    try {
      const res = await fetch("/api/agents/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: resolved.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({
          message: data.error || "Deep research couldn't finish. Please try again.",
          icon: "error",
          variant: "info",
        });
        return;
      }
      // Refresh the lead so the summary, signals, and crawl status update.
      const leadRes = await fetch(`/api/leads/${resolved.id}`);
      if (leadRes.ok) setLead(await leadRes.json());
      setToast({ message: "Deep research complete", icon: "travel_explore", variant: "ai" });
    } catch {
      setToast({ message: "Deep research couldn't finish. Please try again.", icon: "error", variant: "info" });
    } finally {
      setResearching(false);
    }
  };

  const handleDiscard = () => {
    setConfirmDiscard(true);
  };

  const confirmDiscardDraft = () => {
    setConfirmDiscard(false);
    setToast({ message: "Outreach draft discarded", icon: "delete", variant: "info" });
  };

  const handleCloseLead = async () => {
    if (!closeOutcome) return;
    setIsClosing(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome: closeOutcome,
          earnings: closeOutcome === "won" ? Number(closeEarnings) || 0 : 0,
        }),
      });
      if (!res.ok) throw new Error("Failed to close lead");
      const responseData = await res.json();
      setLeadClosed(true);
      setClosedOutcome(closeOutcome);
      setClosedEarnings(responseData.earnings ?? (closeOutcome === "won" ? Number(closeEarnings) || 0 : null));
      setShowCloseModal(false);
      setCloseOutcome(null);
      setCloseEarnings("");
      setToast({ message: `Lead closed as ${closeOutcome}`, icon: "check_circle", variant: "success" });
    } catch {
      setToast({ message: "Failed to close lead", icon: "error", variant: "info" });
    } finally {
      setIsClosing(false);
    }
  };

  const handleReopenLead = async () => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pipelineStage: "INBOUND" }),
      });
      if (!res.ok) throw new Error("Failed to reopen lead");
      setLeadClosed(false);
      setClosedOutcome(null);
      fetchLead();
      setToast({ message: "Lead reopened — moved back to Inbound", icon: "replay", variant: "success" });
    } catch {
      setToast({ message: "Failed to reopen lead", icon: "error", variant: "info" });
    }
  };

  const handleDeleteLead = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete lead");
      setShowDeleteModal(false);
      setToast({ message: "Lead deleted successfully", icon: "delete", variant: "success" });
      setTimeout(() => router.push("/pipeline"), 800);
    } catch {
      setToast({ message: "Failed to delete lead", icon: "error", variant: "info" });
    } finally {
      setIsDeleting(false);
    }
  };

  const openDeleteModal = () => {
    setDeleteStep(1);
    setDeleteConfirmText("");
    setShowDeleteModal(true);
  };

  const handleGenerateSequence = async () => {
    setSequenceLoading(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateStyle: builderStyle,
          intervalValue: builderIntervalValue,
          intervalUnit: builderIntervalUnit,
          emailAccountId: builderEmailAccountId,
          senderName: builderSenderName || undefined,
          senderTitle: builderSenderTitle || undefined,
          senderCompany: builderSenderCompany || undefined,
          stepCount: builderStepCount,
          businessHoursOnly: builderBizHours,
          timezone: builderTimezone,
          useAI: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate sequence");
      await fetchSequence();
      setToast({ message: `${builderStepCount}-email sequence generated with AI`, icon: "auto_awesome", variant: "ai" });
    } catch {
      setToast({ message: "Failed to generate sequence", icon: "error", variant: "info" });
    } finally {
      setSequenceLoading(false);
    }
  };

  const handleSaveEmail = async (emailId: string) => {
    setSavingEmailId(emailId);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailId,
          updates: {
            subject: editSubject,
            body: editBody,
            conditionType: editConditionType || null,
            conditionParentStep: editConditionType ? editConditionParentStep : null,
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save email");
      await fetchSequence();
      setEditingEmailId(null);
      setToast({ message: "Email saved", icon: "check_circle", variant: "success" });
    } catch {
      setToast({ message: "Failed to save email", icon: "error", variant: "info" });
    } finally {
      setSavingEmailId(null);
    }
  };

  const handleUpdateInterval = async () => {
    setSavingInterval(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intervalValue: editIntervalValue, intervalUnit: editIntervalUnit }),
      });
      if (!res.ok) throw new Error("Failed to update interval");
      await fetchSequence();
      setEditingInterval(false);
      setToast({ message: `Interval updated to ${intervalLabel(editIntervalValue, editIntervalUnit)}`, icon: "schedule", variant: "success" });
    } catch {
      setToast({ message: "Failed to update interval", icon: "error", variant: "info" });
    } finally {
      setSavingInterval(false);
    }
  };

  const startEditInterval = () => {
    if (sequence) {
      setEditIntervalValue(sequence.intervalValue || 1);
      setEditIntervalUnit(sequence.intervalUnit || "days");
    }
    setEditingInterval(true);
  };

  const handleRegenerateSequence = async () => {
    setSequenceLoading(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate" }),
      });
      if (!res.ok) throw new Error("Failed to regenerate sequence");
      await fetchSequence();
      setToast({ message: "Sequence regenerated with AI", icon: "auto_awesome", variant: "ai" });
    } catch {
      setToast({ message: "Failed to regenerate sequence", icon: "error", variant: "info" });
    } finally {
      setSequenceLoading(false);
    }
  };

  const handleActivateSequence = async () => {
    setSequenceLoading(true);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", sendMode }),
      });
      const data = await res.json().catch(() => ({}));

      if (data.alreadyActive) {
        await fetchSequence();
        setShowActivateModal(false);
        setToast({ message: "Sequence is already active", icon: "check_circle", variant: "success" });
        return;
      }

      if (!res.ok) throw new Error(data.error || "Failed to activate sequence");
      await fetchSequence();
      setShowActivateModal(false);
      setToast({ message: sendMode === "automated" ? "Sequence activated — first email sending now" : "Sequence activated — send emails manually", icon: "schedule_send", variant: "success" });
    } catch {
      setToast({ message: "Failed to activate sequence", icon: "error", variant: "info" });
      setShowActivateModal(false);
    } finally {
      setSequenceLoading(false);
    }
  };

  const handleSendSequenceEmail = async (emailId: string) => {
    setSendingEmailId(emailId);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailId, action: "send" }),
      });
      if (!res.ok) throw new Error("Failed to send email");
      await fetchSequence();
      setToast({ message: "Email sent successfully", icon: "send", variant: "success" });
    } catch {
      setToast({ message: "Failed to send email", icon: "error", variant: "info" });
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleRetrySequenceEmail = async (emailId: string) => {
    setSendingEmailId(emailId);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailId, action: "retry" }),
      });
      if (!res.ok) throw new Error("Failed to retry email");
      await fetchSequence();
      setToast({ message: "Email retry sent successfully", icon: "replay", variant: "success" });
    } catch {
      setToast({ message: "Failed to retry email", icon: "error", variant: "info" });
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleCancelSequence = async () => {
    setShowCancelSequenceModal(false);
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      if (!res.ok) throw new Error("Failed to cancel sequence");
      await fetchSequence();
      setToast({ message: "Email sequence cancelled", icon: "cancel", variant: "info" });
    } catch {
      setToast({ message: "Failed to cancel sequence", icon: "error", variant: "info" });
    }
  };

  const handleAddStep = async () => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addStep" }),
      });
      if (!res.ok) throw new Error("Failed to add step");
      await fetchSequence();
      setToast({ message: "New step added", icon: "add_circle", variant: "success" });
    } catch {
      setToast({ message: "Failed to add step", icon: "error", variant: "info" });
    }
  };

  const handleRemoveStep = async (emailId: string) => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "removeStep", emailId }),
      });
      if (!res.ok) throw new Error("Failed to remove step");
      await fetchSequence();
      setToast({ message: "Step removed", icon: "delete", variant: "info" });
    } catch {
      setToast({ message: "Failed to remove step", icon: "error", variant: "info" });
    }
  };

  const handleAddVariant = async (emailId: string) => {
    try {
      const res = await fetch(`/api/leads/${resolved.id}/sequence`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addVariant", emailId }),
      });
      if (!res.ok) throw new Error("Failed to add variant");
      await fetchSequence();
      setToast({ message: "A/B variant added — edit variant B content", icon: "science", variant: "success" });
    } catch {
      setToast({ message: "Failed to add variant", icon: "error", variant: "info" });
    }
  };

  const startEditingEmail = (email: SequenceEmail) => {
    setEditingEmailId(email.id);
    setEditSubject(email.subject);
    setEditBody(email.body);
    setEditConditionType(email.conditionType || "");
    setEditConditionParentStep(email.conditionParentStep || Math.max(1, email.stepNumber - 1));
  };

  const intervalLabel = (value: number | null, unit: string | null) => {
    if (!value || !unit) return "";
    const singular = value === 1;
    if (singular) {
      const s = unit.endsWith("s") ? unit.slice(0, -1) : unit;
      return `${value} ${s}`;
    }
    return `${value} ${unit}`;
  };

  const inputClass = "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all";

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-8 animate-fade-in">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      <ConfirmModal
        isOpen={confirmSend}
        title="Send Email"
        message={`Send this outreach email to ${lead.email}? This action will be logged.`}
        confirmLabel="Send Email"
        variant="info"
        onConfirm={confirmSendEmail}
        onCancel={() => setConfirmSend(false)}
      />

      <ConfirmModal
        isOpen={confirmDiscard}
        title="Discard Draft"
        message="Are you sure you want to discard this AI-generated outreach draft? This action cannot be undone."
        confirmLabel="Discard"
        variant="danger"
        onConfirm={confirmDiscardDraft}
        onCancel={() => setConfirmDiscard(false)}
      />

      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isClosing && setShowCloseModal(false)} />
          <div className="relative glass-card w-full max-w-md p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-surface-container-highest flex items-center justify-center shrink-0 text-amber-400">
                <span className="material-symbols-outlined">flag</span>
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold mb-1">Close Lead</h3>
                <p className="text-sm text-text-secondary mb-4">Mark this lead as won or lost to close it out.</p>
                <div className="flex flex-col gap-3">
                  <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Outcome</span>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setCloseOutcome("won")}
                      className={`flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all cursor-pointer ${
                        closeOutcome === "won"
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                          : "bg-bg-deep text-text-secondary border border-border-subtle hover:border-text-secondary"
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm mr-1.5 align-middle">emoji_events</span>
                      Won
                    </button>
                    <button
                      type="button"
                      onClick={() => setCloseOutcome("lost")}
                      className={`flex-1 py-2.5 rounded-lg font-semibold text-sm transition-all cursor-pointer ${
                        closeOutcome === "lost"
                          ? "bg-red-500/20 text-red-400 border border-red-500/40"
                          : "bg-bg-deep text-text-secondary border border-border-subtle hover:border-text-secondary"
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm mr-1.5 align-middle">cancel</span>
                      Lost
                    </button>
                  </div>
                  {closeOutcome === "won" && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Earnings (USD)</span>
                      <input
                        type="number"
                        value={closeEarnings}
                        onChange={(e) => setCloseEarnings(e.target.value)}
                        placeholder="0"
                        min="0"
                        className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="secondary" size="sm" onClick={() => { setShowCloseModal(false); setCloseOutcome(null); setCloseEarnings(""); }} disabled={isClosing}>Cancel</Button>
              <Button variant="primary" size="sm" onClick={handleCloseLead} disabled={!closeOutcome || isClosing}>
                {isClosing ? "Closing..." : "Confirm"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Lead — Two-Step Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isDeleting && setShowDeleteModal(false)} />
          <div className="relative glass-card w-full max-w-md p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0 text-red-400">
                <span className="material-symbols-outlined">delete</span>
              </div>
              <div className="flex-1">
                {deleteStep === 1 ? (
                  <>
                    <h3 className="text-base font-semibold mb-1">Delete Lead</h3>
                    <p className="text-sm text-text-secondary">Are you sure you want to delete <span className="text-text-primary font-medium">{lead.name}</span>? This will remove all associated data including events, actions, and email sequences.</p>
                  </>
                ) : (
                  <>
                    <h3 className="text-base font-semibold mb-1 text-red-400">Final Confirmation</h3>
                    <p className="text-sm text-text-secondary mb-3">This action cannot be undone. Type <span className="font-mono font-bold text-red-400">DELETE</span> to confirm:</p>
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="Type DELETE to confirm"
                      autoFocus
                      className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30 transition-all font-mono"
                    />
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <Button variant="secondary" size="sm" onClick={() => setShowDeleteModal(false)} disabled={isDeleting}>Cancel</Button>
              {deleteStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="inline-flex items-center gap-2 rounded-lg font-semibold transition-all duration-150 active:scale-[0.96] cursor-pointer px-3 py-1.5 text-xs bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 hover:border-red-500/50"
                >
                  Yes, Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDeleteLead}
                  disabled={deleteConfirmText !== "DELETE" || isDeleting}
                  className={`inline-flex items-center gap-2 rounded-lg font-semibold transition-all duration-150 active:scale-[0.96] px-3 py-1.5 text-xs border ${
                    deleteConfirmText === "DELETE" && !isDeleting
                      ? "bg-red-500 text-white border-red-500 hover:bg-red-600 cursor-pointer"
                      : "bg-red-500/10 text-red-400/40 border-red-500/20 cursor-not-allowed"
                  }`}
                >
                  {isDeleting ? (
                    <>
                      <div className="w-3 h-3 border border-white/50 border-t-white rounded-full animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm">delete_forever</span>
                      Confirm Delete
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Back Navigation & Actions */}
      <div className="flex items-center justify-between gap-2">
        <Link href="/pipeline" className="flex items-center gap-1.5 text-text-secondary hover:text-text-primary transition-colors text-xs sm:text-sm shrink-0">
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          <span className="hidden sm:inline">Back to Pipeline</span>
        </Link>
        <div className="flex gap-1.5 sm:gap-3 overflow-x-auto pb-1 sm:pb-0 sm:overflow-visible">
          {isEditing ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(false)} title="Cancel editing">
                <span className="material-symbols-outlined text-sm">close</span>
                <span className="hidden sm:inline">Cancel</span>
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveEdit} title="Save changes">
                <span className="material-symbols-outlined text-sm">save</span>
                <span className="hidden sm:inline">Save</span>
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={() => setShowResponses(true)} disabled={leadClosed} title={leadClosed ? "Lead is closed" : "Check email responses"}>
                <span className="material-symbols-outlined text-sm">mail</span>
                <span className="hidden sm:inline">Responses</span>
              </Button>
              <Button variant="ai" size="sm" onClick={() => setShowReachOutModal(true)} disabled={leadClosed} title={leadClosed ? "Lead is closed" : "Send outreach email"}>
                <span className="material-symbols-outlined text-sm">send</span>
                <span className="hidden sm:inline">Reach Out</span>
              </Button>
              <Button variant="ai" size="sm" onClick={handleDeepResearch} loading={researching} disabled={leadClosed || researching} title={leadClosed ? "Lead is closed" : "Use AI to research this lead"}>
                {!researching && <span className="material-symbols-outlined text-sm">travel_explore</span>}
                <span className="hidden sm:inline">{researching ? "Researching…" : "Deep Research"}</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setShowScheduleModal(true)} disabled={leadClosed} title={leadClosed ? "Lead is closed" : "Schedule a meeting with this lead"}>
                <span className="material-symbols-outlined text-sm">calendar_month</span>
                <span className="hidden sm:inline">Schedule</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setIsEditing(true)} disabled={leadClosed} title={leadClosed ? "Lead is closed" : "Edit lead details"}>
                <span className="material-symbols-outlined text-sm">edit</span>
                <span className="hidden sm:inline">Edit</span>
              </Button>
              {leadClosed ? (
                <Button variant="primary" size="sm" onClick={handleReopenLead} title="Move this lead back to the active pipeline">
                  <span className="material-symbols-outlined text-sm">replay</span>
                  <span className="hidden sm:inline">Reopen</span>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setShowCloseModal(true)} title="Close this lead">
                  <span className="material-symbols-outlined text-sm">close</span>
                  <span className="hidden sm:inline">Close</span>
                </Button>
              )}
              <button
                type="button"
                onClick={openDeleteModal}
                title="Delete this lead"
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg font-semibold transition-all duration-150 active:scale-[0.96] cursor-pointer px-2 sm:px-3 py-1.5 text-xs bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 hover:border-red-500/50 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={leadClosed}
              >
                <span className="material-symbols-outlined text-sm">delete</span>
                <span className="hidden sm:inline">Delete</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Closed Lead Banner */}
      {leadClosed && (
        <div className={`rounded-xl p-4 flex items-center gap-3 border ${
          closedOutcome === "won"
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            : "bg-red-500/10 border-red-500/30 text-red-400"
        }`}>
          <span className="material-symbols-outlined text-2xl">
            {closedOutcome === "won" ? "emoji_events" : "cancel"}
          </span>
          <div className="flex-1">
            <p className="font-semibold text-sm">
              Lead Closed — {closedOutcome === "won" ? "Won" : "Lost"}
            </p>
            <p className="text-xs opacity-80">
              {closedOutcome === "won"
                ? `Earnings: $${Number(closedEarnings || 0).toLocaleString()} USD`
                : "This lead was marked as lost."}
            </p>
          </div>
          <span className="material-symbols-outlined text-lg opacity-50">check_circle</span>
        </div>
      )}

      {/* Profile Header */}
      <div className={leadClosed ? "opacity-40 pointer-events-none select-none" : ""}>
      <div className="glass-card rounded-xl p-3 sm:p-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 sm:w-64 sm:h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="flex items-center gap-3 sm:gap-5 relative z-10">
          {/* Avatar */}
          <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-xl sm:text-2xl font-bold shrink-0 border-2 border-border-subtle">
            {initials}
          </div>
          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-base sm:text-lg font-bold text-text-primary truncate">{lead.name}</h1>
              {lead.intentScore >= 80 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] sm:text-xs font-semibold flex items-center gap-0.5 shrink-0">
                  <span className="material-symbols-outlined text-xs">bolt</span>
                  <span className="hidden sm:inline">High Intent</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-secondary text-xs">
              {lead.title && (
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">work</span>
                  {isEditing ? (
                    <input value={editData.title} onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                      className="bg-transparent border-b border-primary-container text-text-primary focus:outline-none w-32" />
                  ) : lead.title}
                </span>
              )}
              {lead.company && (
                <span className="flex items-center gap-1 text-text-primary font-medium">
                  <span className="material-symbols-outlined text-xs">apartment</span>
                  {lead.company}
                </span>
              )}
              {lead.location && (
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">location_on</span>
                  {lead.location}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 mt-2 pt-2 border-t border-border-subtle">
              <div>
                <span className="text-text-secondary text-[10px] uppercase tracking-wider font-semibold">Score</span>
                <span className="text-base font-bold text-emerald-400 ml-1">{lead.intentScore}/100</span>
              </div>
              {lead.source && (
                <div>
                  <span className="text-text-secondary text-[10px] uppercase tracking-wider font-semibold">Source</span>
                  <span className="text-xs text-text-primary ml-1 capitalize">{lead.source.replace("_", " ")}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI: Suggested next action (Phase 5) */}
      <div className="glass-card rounded-xl p-4 border border-border-subtle bg-gradient-to-r from-primary/5 to-secondary/5">
        {nextAction ? (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-primary text-lg">tips_and_updates</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-text-secondary">Suggested next action</p>
              <p className="text-sm font-semibold text-text-primary">{nextAction.action}</p>
              <p className="text-xs text-text-secondary mt-0.5">{nextAction.reason}</p>
            </div>
            <button
              onClick={fetchNextAction}
              disabled={nextActionLoading}
              title="Refresh suggestion"
              className="text-text-secondary hover:text-text-primary transition-colors shrink-0 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-lg ${nextActionLoading ? "animate-spin" : ""}`}>
                {nextActionLoading ? "progress_activity" : "refresh"}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-primary text-lg">tips_and_updates</span>
              </div>
              <p className="text-sm text-text-secondary truncate">Not sure what to do next with this lead?</p>
            </div>
            <Button variant="ai" size="sm" onClick={fetchNextAction} disabled={nextActionLoading}>
              <span className={`material-symbols-outlined text-sm ${nextActionLoading ? "animate-spin" : ""}`}>
                {nextActionLoading ? "progress_activity" : "auto_awesome"}
              </span>
              {nextActionLoading ? "Thinking..." : "Suggest"}
            </Button>
          </div>
        )}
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
                  <button
                    onClick={() => copyToClipboard(lead.email, "email")}
                    className="text-text-secondary hover:text-primary transition-colors cursor-pointer relative"
                    title="Copy email"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {copiedField === "email" ? "check" : "content_copy"}
                    </span>
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Phone Number</span>
                <div className="flex items-center justify-between bg-bg-deep rounded-lg px-3 py-2 border border-border-subtle">
                  {isEditing ? (
                    <input value={editData.phone} onChange={(e) => setEditData({ ...editData, phone: e.target.value })} className={inputClass + " border-none p-0 bg-transparent"} />
                  ) : (
                    <span className="text-sm text-text-primary">{lead.phone || "\u2014"}</span>
                  )}
                  <button
                    onClick={() => copyToClipboard(lead.phone || "", "phone")}
                    className="text-text-secondary hover:text-primary transition-colors cursor-pointer relative"
                    title="Copy phone"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {copiedField === "phone" ? "check" : "content_copy"}
                    </span>
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Social</span>
                <div className="flex gap-2 mt-1">
                  <a className="p-2 rounded-lg bg-bg-deep border border-border-subtle text-text-secondary hover:text-primary hover:border-primary transition-all" href={lead.linkedin ? `https://${lead.linkedin}` : "#"}>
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
                { label: "Company", value: lead.company || "\u2014", key: "company" },
                { label: "Industry", value: lead.industry || org?.industry || "\u2014", key: "industry" },
                { label: "Company Size", value: lead.companySize || org?.companySize || "\u2014", key: "companySize" },
                { label: "Revenue", value: lead.revenue || org?.revenue || "\u2014", key: "revenue" },
              ].map((item) => (
                <div key={item.label} className="flex flex-col gap-1">
                  <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">{item.label}</span>
                  {isEditing ? (
                    <input
                      value={(editData as any)[item.key] ?? ""}
                      onChange={(e) => setEditData({ ...editData, [item.key]: e.target.value })}
                      className="bg-bg-deep border border-border-subtle rounded px-2 py-1 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                      placeholder={`Enter ${item.label.toLowerCase()}`}
                    />
                  ) : (
                    <span className="text-sm text-text-primary">{item.value}</span>
                  )}
                </div>
              ))}
            </div>
            {lead.techStack && lead.techStack.length > 0 && (
              <div className="mt-6 pt-4 border-t border-border-subtle">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold block mb-3">Tech Stack (Identified)</span>
                <div className="flex flex-wrap gap-2">
                  {lead.techStack.map((tech: string) => (
                    <span key={tech} className="px-2 py-1 rounded bg-bg-deep border border-border-subtle text-text-primary text-xs font-medium">{tech}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Additional Info */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">info</span>
              Additional Info
            </h3>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Company Website</span>
                {isEditing ? (
                  <input
                    value={editData.companyWebsite}
                    onChange={(e) => setEditData({ ...editData, companyWebsite: e.target.value })}
                    className="bg-bg-deep border border-border-subtle rounded px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                    placeholder="https://example.com"
                  />
                ) : (
                  <span className="text-sm text-text-primary">{lead.companyWebsite || "\u2014"}</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Bio</span>
                {isEditing ? (
                  <textarea
                    value={editData.bio}
                    onChange={(e) => setEditData({ ...editData, bio: e.target.value })}
                    className="bg-bg-deep border border-border-subtle rounded px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container min-h-[80px]"
                    placeholder="Brief bio or description"
                  />
                ) : (
                  <span className="text-sm text-text-primary whitespace-pre-wrap">{lead.bio || "\u2014"}</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Interests</span>
                {isEditing ? (
                  <input
                    value={editData.interests}
                    onChange={(e) => setEditData({ ...editData, interests: e.target.value })}
                    className="bg-bg-deep border border-border-subtle rounded px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                    placeholder="Comma-separated interests"
                  />
                ) : (
                  <span className="text-sm text-text-primary">{lead.interests || "\u2014"}</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Notes</span>
                {isEditing ? (
                  <textarea
                    value={editData.notes}
                    onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                    className="bg-bg-deep border border-border-subtle rounded px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container min-h-[80px]"
                    placeholder="Internal notes"
                  />
                ) : (
                  <span className="text-sm text-text-primary whitespace-pre-wrap">{lead.notes || "\u2014"}</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Crawl / Enrichment Status */}
          {(() => {
            const crawlAction = lead.agentActions?.find((a: any) => a.agentType === "WEB_SCRAPER");
            if (!crawlAction) return null;
            const statusColors: Record<string, string> = {
              PENDING: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
              RUNNING: "bg-blue-500/20 text-blue-400 border-blue-500/30",
              COMPLETED: "bg-green-500/20 text-green-400 border-green-500/30",
              FAILED: "bg-red-500/20 text-red-400 border-red-500/30",
            };
            const statusIcons: Record<string, string> = {
              PENDING: "hourglass_top",
              RUNNING: "sync",
              COMPLETED: "check_circle",
              FAILED: "error",
            };
            const s = crawlAction.status || "PENDING";
            return (
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border-subtle bg-surface-container/50">
                <span className={`material-symbols-outlined text-sm ${s === "RUNNING" ? "animate-spin" : ""}`}>
                  {statusIcons[s] || "hourglass_top"}
                </span>
                <span className="text-xs font-medium">Web Crawl:</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${statusColors[s] || statusColors.PENDING}`}>
                  {s}
                </span>
                {crawlAction.lastError && <span className="text-xs text-red-400 ml-auto truncate max-w-[200px]">{crawlAction.lastError}</span>}
                {crawlAction.startedAt && <span className="text-xs text-text-secondary ml-2">{new Date(crawlAction.startedAt).toLocaleTimeString()}</span>}
              </div>
            );
          })()}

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
                  <div className="flex items-center gap-2">
                    {!isDraftApproved && (
                      <Button variant="primary" size="sm" onClick={handleApproveDraft} title="Moves this lead to 'Ready for Human' stage for personal follow-up">
                        <span className="material-symbols-outlined text-sm">robot_2</span>
                        <span className="hidden sm:inline">Approve Draft</span>
                      </Button>
                    )}
                    {isDraftApproved && (
                      <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded bg-tertiary/20 text-tertiary border border-tertiary/30">
                        <span className="material-symbols-outlined text-sm">check_circle</span>
                        Approved
                      </span>
                    )}
                    <div className="group relative">
                      <span className="material-symbols-outlined text-sm text-text-secondary/60 hover:text-text-primary cursor-help transition-colors">help</span>
                      <div className="absolute right-0 top-full mt-1 w-56 p-2.5 rounded-lg bg-surface-container-high border border-border-subtle shadow-xl text-xs text-text-secondary opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                        Approving the draft moves this lead to the <strong className="text-text-primary">Ready for Human</strong> stage, signaling it&apos;s ready for personal follow-up.
                      </div>
                    </div>
                  </div>
                </div>
                <p className="text-base text-text-primary leading-relaxed bg-bg-deep/40 p-4 rounded-lg border border-secondary/20 backdrop-blur-sm">
                  {lead.aiContextSummary}
                </p>
                {lead.aiSignals && lead.aiSignals.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {lead.aiSignals.map((signal: string) => (
                      <StatusBadge key={signal} label={signal} color="purple" />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            (() => {
              // Honest status keyed off the latest WEB_SCRAPER action, instead of
              // a perpetual "in progress" bar that showed even when nothing ran.
              const crawl = lead.agentActions?.find((a: any) => a.agentType === "WEB_SCRAPER");
              const status = crawl?.status;

              // Actively running (e.g. background queue enrichment) → in-progress.
              if (status === "RUNNING" || status === "PENDING") {
                return (
                  <div className="ai-insight-card rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-secondary animate-spin-slow">psychology</span>
                      <h3 className="text-lg font-semibold">AI Analysis In Progress</h3>
                    </div>
                    <p className="text-sm text-text-secondary">Our agents are enriching this lead&apos;s profile. This can take up to a minute.</p>
                    <div className="mt-3 h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-secondary to-primary h-full rounded-full w-[65%] animate-shimmer" />
                    </div>
                  </div>
                );
              }

              // Latest attempt failed → show the reason + a retry. The enrich
              // route stores the friendly error in `output` as { error }.
              if (status === "FAILED") {
                let reason = "";
                try {
                  const parsed = crawl?.output ? JSON.parse(crawl.output) : null;
                  if (parsed && typeof parsed.error === "string") reason = parsed.error;
                } catch { /* ignore malformed output — use the generic message */ }
                return (
                  <div className="ai-insight-card rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="material-symbols-outlined text-red-400">error</span>
                      <h3 className="text-lg font-semibold">Deep Research Failed</h3>
                    </div>
                    <p className="text-sm text-text-secondary mb-4">
                      {reason || "The last research attempt didn't finish. You can try again."}
                    </p>
                    <Button variant="ai" size="sm" onClick={handleDeepResearch} loading={researching} disabled={leadClosed || researching}>
                      {!researching && <span className="material-symbols-outlined text-sm">refresh</span>}
                      <span>{researching ? "Researching…" : "Retry Deep Research"}</span>
                    </Button>
                  </div>
                );
              }

              // Nothing running and no summary yet → an in-context CTA to start.
              return (
                <div className="ai-insight-card rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="material-symbols-outlined text-secondary">travel_explore</span>
                    <h3 className="text-lg font-semibold">Deep Research</h3>
                  </div>
                  <p className="text-sm text-text-secondary mb-4">
                    Let AI research this lead — it crawls their company site and surfaces context, buying signals, and talking points for outreach.
                  </p>
                  <Button variant="ai" size="sm" onClick={handleDeepResearch} loading={researching} disabled={leadClosed || researching}>
                    {!researching && <span className="material-symbols-outlined text-sm">travel_explore</span>}
                    <span>{researching ? "Researching…" : "Run Deep Research"}</span>
                  </Button>
                </div>
              );
            })()
          )}

          {/* Suggested Outreach */}
          <div className="glass-card rounded-xl flex flex-col" id="outreach">
            <div className="p-5 border-b border-border-subtle flex justify-between items-center bg-bg-deep/30 rounded-t-xl">
              <h3 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">mark_email_unread</span>
                Suggested Outreach
              </h3>
              <div className="flex gap-2 items-center">
                {savedTemplates.length > 0 && (
                  <select
                    aria-label="Load a saved template"
                    defaultValue=""
                    onChange={(e) => { if (e.target.value) { applyTemplate(e.target.value); e.target.value = ""; } }}
                    className="bg-bg-deep border border-border-subtle rounded-lg px-2 py-1.5 text-xs text-text-secondary focus:outline-none focus:ring-1 focus:ring-secondary cursor-pointer max-w-[160px]"
                    title="Load a saved template"
                  >
                    <option value="">Use template…</option>
                    {savedTemplates.map((t) => (
                      <option key={t.id} value={t.id}>{t.template_name}</option>
                    ))}
                  </select>
                )}
                <button
                  onClick={handleRegenerateOutreach}
                  disabled={regeneratingOutreach}
                  className="p-1.5 rounded-lg hover:bg-surface-container text-text-secondary hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
                  title="Regenerate"
                >
                  <span className={`material-symbols-outlined text-sm ${regeneratingOutreach ? "animate-spin" : ""}`}>refresh</span>
                </button>
                <button className="p-1.5 rounded-lg hover:bg-surface-container text-text-secondary hover:text-primary transition-colors cursor-pointer" title="Settings">
                  <span className="material-symbols-outlined text-sm">tune</span>
                </button>
              </div>
            </div>
            {outreachSent ? (
              <div className="p-8 flex-1 flex items-center justify-center">
                <div className="text-center">
                  <span className="material-symbols-outlined text-5xl text-tertiary mb-3 block">check_circle</span>
                  <p className="text-base font-semibold text-text-primary mb-1">Outreach Email Sent</p>
                  <p className="text-sm text-text-secondary">This email has been delivered. Generate a new draft to send another.</p>
                </div>
              </div>
            ) : lead.outreachSubject && lead.outreachBody ? (
              <>
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Subject</label>
                    <input type="text" value={outreachEditSubject} onChange={(e) => setOutreachEditSubject(e.target.value)}
                      className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary focus:border-secondary transition-all" />
                  </div>
                  <div className="flex flex-col gap-1.5 flex-1">
                    <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Message Body</label>
                    <textarea value={outreachEditBody} onChange={(e) => setOutreachEditBody(e.target.value)} rows={8}
                      className="w-full flex-1 min-h-[200px] bg-bg-deep border border-border-subtle rounded-lg px-3 py-3 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-secondary focus:border-secondary transition-all resize-none leading-relaxed" />
                    <p className="text-[11px] text-text-secondary/70">
                      Personalize with <code className="text-secondary">{"{{firstName}}"}</code>, <code className="text-secondary">{"{{company}}"}</code>, <code className="text-secondary">{"{{title}}"}</code> — filled in from the lead when the email sends.
                    </p>
                  </div>
                </div>
                <div className="p-4 border-t border-border-subtle bg-bg-deep/30 rounded-b-xl flex justify-between items-center">
                  <div className="flex items-center gap-2 text-text-secondary text-xs">
                    <span className="material-symbols-outlined text-sm text-secondary">psychiatry</span>
                    Agent drafted {lead.outreachConfidence != null ? `\u2022 ${lead.outreachConfidence}% Confidence` : ""}
                  </div>
                  <div className="flex gap-3">
                    <Button variant="secondary" size="sm" onClick={handleSaveOutreach} disabled={savingOutreach}>
                      <span className={`material-symbols-outlined text-sm ${savingOutreach ? "animate-spin" : ""}`}>
                        {savingOutreach ? "progress_activity" : "save"}
                      </span>
                      {savingOutreach ? "Saving..." : "Save Edits"}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleDiscard}>Discard</Button>
                    <Button variant="ai" size="sm" onClick={handleSendEmail}>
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
                  {savedTemplates.length > 0 && (
                    <p className="text-xs text-text-secondary/70 mt-2">Or pick a saved template above to start writing now.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Email Sequence */}
          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">schedule_send</span>
                Email Sequence
              </h3>
              {sequence && sequence.status === "active" && (
                <Button variant="secondary" size="sm" onClick={() => setShowCancelSequenceModal(true)}>
                  <span className="material-symbols-outlined text-sm">cancel</span>
                  Cancel Sequence
                </Button>
              )}
            </div>

            {/* ---- No sequence: Builder Form ---- */}
            {!sequence ? (
              <div className="flex flex-col gap-5">
                {/* Template Style Picker */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Template Style</label>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {TEMPLATE_STYLES.map((style) => (
                      <button
                        key={style.value}
                        type="button"
                        onClick={() => setBuilderStyle(style.value)}
                        className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border transition-all cursor-pointer ${
                          builderStyle === style.value
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                            : "border-border-subtle bg-bg-deep hover:border-text-secondary"
                        }`}
                      >
                        <div className="w-6 h-6 rounded-full border border-border-subtle" style={{ backgroundColor: style.color }} />
                        <span className="text-[10px] font-semibold text-text-secondary truncate w-full text-center">{style.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interval Config */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Interval Between Emails</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={builderIntervalValue}
                      onChange={(e) => setBuilderIntervalValue(Math.max(1, Number(e.target.value) || 1))}
                      className="w-24 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                    />
                    <select
                      value={builderIntervalUnit}
                      onChange={(e) => setBuilderIntervalUnit(e.target.value)}
                      className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                    >
                      <option value="minutes">Minutes</option>
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                    </select>
                  </div>
                </div>

                {/* Email Account Dropdown */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Email Account</label>
                  <select
                    value={builderEmailAccountId}
                    onChange={(e) => setBuilderEmailAccountId(e.target.value)}
                    disabled={emailAccountsLoading}
                    className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all disabled:opacity-50"
                  >
                    {emailAccountsLoading ? (
                      <option>Loading accounts...</option>
                    ) : emailAccounts.length === 0 ? (
                      <option value="">No accounts available</option>
                    ) : (
                      <>
                        <option value="">Select an account</option>
                        {emailAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>{acc.email} ({acc.provider})</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                {/* Sender Info */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Sender Information</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Sender name"
                      value={builderSenderName}
                      onChange={(e) => setBuilderSenderName(e.target.value)}
                      className="bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                    />
                    <input
                      type="text"
                      placeholder="Title"
                      value={builderSenderTitle}
                      onChange={(e) => setBuilderSenderTitle(e.target.value)}
                      className="bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                    />
                    <input
                      type="text"
                      placeholder="Company"
                      value={builderSenderCompany}
                      onChange={(e) => setBuilderSenderCompany(e.target.value)}
                      className="bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                    />
                  </div>
                </div>

                {/* Step Count */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Number of Emails</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={2}
                      max={10}
                      value={builderStepCount}
                      onChange={(e) => setBuilderStepCount(Number(e.target.value))}
                      className="flex-1 accent-primary"
                    />
                    <span className="text-sm font-bold text-text-primary w-8 text-center">{builderStepCount}</span>
                  </div>
                  <p className="text-xs text-text-secondary">AI will generate {builderStepCount} personalized emails for this sequence</p>
                </div>

                {/* Business Hours & Timezone */}
                <div className="flex flex-col gap-2">
                  <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Scheduling</label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={builderBizHours}
                        onChange={(e) => setBuilderBizHours(e.target.checked)}
                        className="w-4 h-4 rounded border-border-subtle text-primary focus:ring-primary accent-primary"
                      />
                      <span className="text-sm text-text-primary">Business hours only</span>
                      <span className="text-xs text-text-secondary">(Mon-Fri, 9am-5pm)</span>
                    </label>
                    {builderBizHours && (
                      <select
                        value={builderTimezone}
                        onChange={(e) => setBuilderTimezone(e.target.value)}
                        className="bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                      >
                        <option value="UTC">UTC</option>
                        <option value="America/New_York">Eastern (ET)</option>
                        <option value="America/Chicago">Central (CT)</option>
                        <option value="America/Denver">Mountain (MT)</option>
                        <option value="America/Los_Angeles">Pacific (PT)</option>
                        <option value="Europe/London">London (GMT/BST)</option>
                        <option value="Europe/Berlin">Berlin (CET)</option>
                        <option value="Asia/Tokyo">Tokyo (JST)</option>
                        <option value="Asia/Shanghai">Shanghai (CST)</option>
                        <option value="Australia/Sydney">Sydney (AEST)</option>
                        <option value="Africa/Lagos">Lagos (WAT)</option>
                      </select>
                    )}
                  </div>
                </div>

                {/* Generate Button */}
                <Button variant="ai" size="sm" onClick={handleGenerateSequence} loading={sequenceLoading} className="self-start">
                  <span className="material-symbols-outlined text-sm">auto_awesome</span>
                  {sequenceLoading ? "Generating..." : "Generate with AI"}
                </Button>
              </div>
            ) : sequence.status === "draft" ? (
              /* ---- Draft: Preview & Edit Page ---- */
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <StatusBadge label="Draft" color="gray" />
                  {sequence.templateStyle && (
                    <span className="text-xs text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded capitalize">{sequence.templateStyle}</span>
                  )}
                  {sequence.businessHoursOnly && (
                    <span className="text-xs text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">schedule</span>
                      Biz hours ({sequence.timezone})
                    </span>
                  )}
                  {sequence.intervalValue && sequence.intervalUnit && (
                    editingInterval ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={editIntervalValue}
                          onChange={(e) => setEditIntervalValue(Math.max(1, Number(e.target.value)))}
                          className="w-14 bg-bg-deep border border-border-subtle rounded px-2 py-0.5 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                        />
                        <select
                          value={editIntervalUnit}
                          onChange={(e) => setEditIntervalUnit(e.target.value)}
                          className="bg-bg-deep border border-border-subtle rounded px-1.5 py-0.5 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                        >
                          <option value="minutes">min</option>
                          <option value="hours">hrs</option>
                          <option value="days">days</option>
                        </select>
                        <button onClick={handleUpdateInterval} disabled={savingInterval} className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-light disabled:opacity-50">
                          {savingInterval && <span className="material-symbols-outlined text-xs animate-spin">progress_activity</span>}
                          {savingInterval ? "Saving..." : "Save"}
                        </button>
                        <button onClick={() => setEditingInterval(false)} className="text-xs text-text-secondary hover:text-text-primary">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button onClick={startEditInterval} className="text-xs text-text-secondary hover:text-primary transition-colors flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">edit</span>
                        {intervalLabel(sequence.intervalValue, sequence.intervalUnit)} apart
                      </button>
                    )
                  )}
                </div>

                {/* Email list — vertical flow builder */}
                <div className="flex flex-col gap-1">
                  {sequence.emails.filter(e => !e.variantOf).map((email, idx) => {
                    const variants = sequence.emails.filter(e => e.variantOf === email.id);
                    return (
                      <div key={email.id}>
                        {/* Connector line between steps */}
                        {idx > 0 && (
                          <div className="flex items-center gap-2 pl-5 py-1 text-text-secondary">
                            <div className="w-px h-3 bg-border-subtle" />
                            <span className="material-symbols-outlined text-[10px]">arrow_downward</span>
                            <span className="text-[10px]">{intervalLabel(email.stepNumber > 1 ? (sequence.intervalValue || 2) : 0, sequence.intervalUnit || "days")}</span>
                          </div>
                        )}

                        <div className="bg-bg-deep rounded-lg border border-border-subtle p-4">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className="text-xs font-semibold text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded">
                              Step {email.stepNumber}
                            </span>
                            <StatusBadge
                              label={email.status.charAt(0).toUpperCase() + email.status.slice(1)}
                              color={email.status === "sent" ? "green" : email.status === "ready" ? "blue" : "gray"}
                            />
                            {/* Condition badge */}
                            {email.conditionType && (
                              <span className="text-[10px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <span className="material-symbols-outlined text-[10px]">call_split</span>
                                {email.conditionType.replace(/_/g, " ")} (step {email.conditionParentStep})
                              </span>
                            )}
                            {/* A/B indicator */}
                            {variants.length > 0 && (
                              <span className="text-[10px] font-medium text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <span className="material-symbols-outlined text-[10px]">science</span>
                                A/B test ({variants.length + 1} variants)
                              </span>
                            )}
                          </div>

                          {editingEmailId === email.id ? (
                            <div className="flex flex-col gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Subject</label>
                                <input
                                  type="text"
                                  value={editSubject}
                                  onChange={(e) => setEditSubject(e.target.value)}
                                  className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Body</label>
                                <textarea
                                  value={editBody}
                                  onChange={(e) => setEditBody(e.target.value)}
                                  rows={6}
                                  className="w-full min-h-[120px] bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all resize-none"
                                />
                              </div>
                              {/* Condition editor */}
                              <div className="flex flex-col gap-1">
                                <label className="text-text-secondary text-xs uppercase tracking-wider font-semibold">Condition (optional)</label>
                                <div className="flex gap-2">
                                  <select
                                    value={editConditionType}
                                    onChange={(e) => setEditConditionType(e.target.value)}
                                    className="flex-1 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                                  >
                                    <option value="">Always send</option>
                                    <option value="if_opened">If previous opened</option>
                                    <option value="if_not_opened">If previous NOT opened</option>
                                    <option value="if_clicked">If previous clicked</option>
                                    <option value="if_not_clicked">If previous NOT clicked</option>
                                    <option value="if_replied">If previous replied</option>
                                    <option value="if_not_replied">If previous NOT replied</option>
                                  </select>
                                  {editConditionType && (
                                    <input
                                      type="number"
                                      min={1}
                                      max={email.stepNumber - 1}
                                      value={editConditionParentStep}
                                      onChange={(e) => setEditConditionParentStep(Number(e.target.value))}
                                      placeholder="Step #"
                                      className="w-20 bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                                    />
                                  )}
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <Button variant="primary" size="sm" onClick={() => handleSaveEmail(email.id)} loading={savingEmailId === email.id}>
                                  <span className="material-symbols-outlined text-sm">save</span>
                                  {savingEmailId === email.id ? "Saving..." : "Save"}
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => setEditingEmailId(null)}>Cancel</Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1">
                              <p className="text-sm font-medium text-text-primary">{email.subject}</p>
                              <p className="text-xs text-text-secondary line-clamp-3">{email.body}</p>
                              <div className="flex flex-wrap gap-2 mt-2">
                                <Button variant="secondary" size="sm" onClick={() => startEditingEmail(email)}>
                                  <span className="material-symbols-outlined text-sm">edit</span>
                                  Edit
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => {
                                  setPreviewEmailData({
                                    subject: email.subject,
                                    body: email.body,
                                    style: sequence.templateStyle || "professional"
                                  });
                                  setShowEmailPreviewModal(true);
                                }}>
                                  <span className="material-symbols-outlined text-sm">visibility</span>
                                  Preview
                                </Button>
                                {email.stepNumber > 1 && email.status === "draft" && (
                                  <Button variant="secondary" size="sm" onClick={() => handleRemoveStep(email.id)} className="text-red-400 hover:text-red-300">
                                    <span className="material-symbols-outlined text-sm">delete</span>
                                    Remove
                                  </Button>
                                )}
                                {!variants.length && email.status === "draft" && (
                                  <Button variant="secondary" size="sm" onClick={() => handleAddVariant(email.id)}>
                                    <span className="material-symbols-outlined text-sm">science</span>
                                    A/B Test
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* B variants */}
                          {variants.map((v, vi) => (
                            <div key={v.id} className="mt-3 pt-3 border-t border-border-subtle/50">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">Variant {String.fromCharCode(66 + vi)}</span>
                                <span className="text-[10px] text-text-secondary">{v.sendWeight}% traffic</span>
                              </div>
                              <p className="text-sm font-medium text-text-primary">{v.subject}</p>
                              <p className="text-xs text-text-secondary line-clamp-2 mt-0.5">{v.body}</p>
                              <div className="flex gap-2 mt-2">
                                <Button variant="secondary" size="sm" onClick={() => startEditingEmail(v)}>
                                  <span className="material-symbols-outlined text-sm">edit</span>
                                  Edit
                                </Button>
                                <Button variant="secondary" size="sm" onClick={() => handleRemoveStep(v.id)} className="text-red-400 hover:text-red-300">
                                  <span className="material-symbols-outlined text-sm">delete</span>
                                  Remove
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {/* Add Step button */}
                  {sequence.emails.filter(e => !e.variantOf).length < 10 && (
                    <button
                      onClick={handleAddStep}
                      className="mt-2 flex items-center justify-center gap-2 py-3 rounded-lg border-2 border-dashed border-border-subtle hover:border-primary/40 hover:bg-primary/5 transition-all text-text-secondary hover:text-primary cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-lg">add</span>
                      <span className="text-sm font-medium">Add Step</span>
                    </button>
                  )}
                </div>

                {/* Send mode toggle */}
                <div className="flex items-center gap-3 bg-bg-deep rounded-lg border border-border-subtle p-3">
                  <span className="material-symbols-outlined text-sm text-text-secondary">send</span>
                  <span className="text-xs font-medium text-text-secondary">Send Mode:</span>
                  <div className="flex gap-1 bg-surface-container-highest rounded-lg p-0.5">
                    <button
                      onClick={() => setSendMode("automated")}
                      className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all ${sendMode === "automated" ? "bg-primary text-white shadow" : "text-text-secondary hover:text-text-primary"}`}
                    >
                      Automated
                    </button>
                    <button
                      onClick={() => setSendMode("manual")}
                      className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all ${sendMode === "manual" ? "bg-primary text-white shadow" : "text-text-secondary hover:text-text-primary"}`}
                    >
                      Manual
                    </button>
                  </div>
                  <span className="text-xs text-text-secondary ml-auto">
                    {sendMode === "automated" ? "Emails send automatically on interval" : "Click Send for each email"}
                  </span>
                </div>

                {/* Action buttons */}
                <div className="flex gap-3 pt-2">
                  <Button variant="ai" size="sm" onClick={handleRegenerateSequence} loading={sequenceLoading}>
                    <span className="material-symbols-outlined text-sm">auto_awesome</span>
                    {sequenceLoading ? "Regenerating..." : "Regenerate with AI"}
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setShowActivateModal(true)}>
                    <span className="material-symbols-outlined text-sm">play_arrow</span>
                    Activate Sequence
                  </Button>
                </div>
              </div>
            ) : (
              /* ---- Active: Timeline View ---- */
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 mb-1">
                  <StatusBadge
                    label={sequence.status === "active" ? "Active" : sequence.status === "completed" ? "Completed" : "Cancelled"}
                    color={sequence.status === "active" ? "green" : sequence.status === "completed" ? "blue" : "gray"}
                  />
                  {sequence.intervalValue && sequence.intervalUnit && (
                    editingInterval ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={editIntervalValue}
                          onChange={(e) => setEditIntervalValue(Math.max(1, Number(e.target.value)))}
                          className="w-14 bg-bg-deep border border-border-subtle rounded px-2 py-0.5 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                        />
                        <select
                          value={editIntervalUnit}
                          onChange={(e) => setEditIntervalUnit(e.target.value)}
                          className="bg-bg-deep border border-border-subtle rounded px-1.5 py-0.5 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                        >
                          <option value="minutes">min</option>
                          <option value="hours">hrs</option>
                          <option value="days">days</option>
                        </select>
                        <button onClick={handleUpdateInterval} disabled={savingInterval} className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-light disabled:opacity-50">
                          {savingInterval && <span className="material-symbols-outlined text-xs animate-spin">progress_activity</span>}
                          {savingInterval ? "Saving..." : "Save"}
                        </button>
                        <button onClick={() => setEditingInterval(false)} className="text-xs text-text-secondary hover:text-text-primary">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button onClick={startEditInterval} className="text-xs text-text-secondary hover:text-primary transition-colors flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">edit</span>
                        {intervalLabel(sequence.intervalValue, sequence.intervalUnit)} apart
                      </button>
                    )
                  )}
                </div>

                {sequence.emails.map((email, idx) => (
                  <React.Fragment key={email.id}>
                    {/* Interval indicator */}
                    {idx > 0 && sequence.intervalValue && sequence.intervalUnit && (
                      <div className="flex items-center gap-2 pl-4 text-text-secondary">
                        <div className="w-px h-4 bg-border-subtle" />
                        <span className="material-symbols-outlined text-xs">schedule</span>
                        <span className="text-xs">{intervalLabel(sequence.intervalValue, sequence.intervalUnit)} later</span>
                      </div>
                    )}
                    <div className="bg-bg-deep rounded-lg border border-border-subtle p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-semibold text-text-secondary bg-surface-container-highest px-2 py-0.5 rounded">
                              Step {email.stepNumber}
                            </span>
                            <StatusBadge
                              label={
                                email.status === "draft" ? "Draft"
                                : email.status === "scheduled" ? "Scheduled"
                                : email.status === "ready" ? "Ready"
                                : email.status === "sent" ? "Sent"
                                : email.status === "cancelled" ? "Cancelled"
                                : email.status
                              }
                              color={
                                email.status === "sent" ? "green"
                                : email.status === "ready" ? "blue"
                                : email.status === "scheduled" ? "purple"
                                : email.status === "cancelled" ? "red"
                                : "gray"
                              }
                            />
                          </div>
                          <p className="text-sm font-medium text-text-primary truncate">{email.subject}</p>
                          <p className="text-xs text-text-secondary mt-1">
                            {new Date(email.scheduledDate).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                          </p>
                        </div>
                        {email.status === "ready" && (
                          <Button variant="primary" size="sm" onClick={() => handleSendSequenceEmail(email.id)} loading={sendingEmailId === email.id}>
                            <span className="material-symbols-outlined text-sm">send</span>
                            {sendingEmailId === email.id ? "Sending..." : "Send Now"}
                          </Button>
                        )}
                        {email.status === "failed" && (
                          <Button variant="secondary" size="sm" onClick={() => handleRetrySequenceEmail(email.id)} loading={sendingEmailId === email.id} className="text-red-400 border-red-400/30 hover:bg-red-500/10">
                            <span className="material-symbols-outlined text-sm">replay</span>
                            {sendingEmailId === email.id ? "Retrying..." : "Retry"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* Activate Sequence Confirmation Modal */}
          <ConfirmModal
            isOpen={showActivateModal}
            title="Activate Sequence"
            message={sendMode === "automated" ? "This will activate the sequence and send the first email immediately. Subsequent emails will be sent automatically based on the configured interval." : "This will activate the sequence. You will need to manually click Send for each email."}
            confirmLabel="Activate"
            variant="info"
            loading={sequenceLoading}
            onConfirm={handleActivateSequence}
            onCancel={() => setShowActivateModal(false)}
          />

          {/* Cancel Sequence Confirmation Modal */}
          <ConfirmModal
            isOpen={showCancelSequenceModal}
            title="Cancel Sequence"
            message="This will cancel all remaining emails in the sequence. This action cannot be undone."
            confirmLabel="Cancel Sequence"
            variant="danger"
            onConfirm={handleCancelSequence}
            onCancel={() => setShowCancelSequenceModal(false)}
          />

          {/* Email Responses Viewer */}
          <ResponseViewer
            isOpen={showResponses}
            onClose={() => setShowResponses(false)}
            leadId={resolved.id}
            onDraftReply={handleDraftReply}
          />

          {/* Engage Modal */}
          {showEngageModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowEngageModal(false)} />
              <div className="relative glass-card w-full max-w-lg p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold">
                      {getInitials(lead.name)}
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold">Send Email — {lead.name}</h2>
                      <p className="text-xs text-text-secondary">{lead.company} • Intent: {lead.intentScore}/100</p>
                    </div>
                  </div>
                  <button onClick={() => setShowEngageModal(false)} className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                {lead.outreachSubject && lead.outreachBody ? (
                  <>
                    <div className="bg-bg-deep rounded-lg p-4 border border-border-subtle mb-4">
                      <p className="text-xs text-text-secondary mb-1 font-semibold">Subject:</p>
                      <p className="text-sm font-medium mb-3">{lead.outreachSubject}</p>
                      <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-line">{lead.outreachBody}</p>
                    </div>

                    {/* Email Style Selection */}
                    <div className="mb-4">
                      <p className="text-xs text-text-secondary font-semibold mb-2">Email Style:</p>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {[
                          { id: "professional", name: "Professional", color: "#1e40af" },
                          { id: "minimal", name: "Minimal", color: "#0f172a" },
                          { id: "bold", name: "Bold", color: "#b91c1c" },
                          { id: "elegant", name: "Elegant", color: "#0f0f1a" },
                          { id: "friendly", name: "Friendly", color: "#059669" },
                          { id: "modern", name: "Modern", color: "#1e1b4b" },
                          { id: "creative", name: "Creative", color: "#db2777" },
                          { id: "trust", name: "Trust", color: "#0c4a6e" },
                        ].map((style) => (
                          <button
                            key={style.id}
                            onClick={() => setSelectedStyle(style.id)}
                            className={`p-2 rounded-lg border-2 transition-all text-center ${
                              selectedStyle === style.id
                                ? "border-primary bg-primary/10"
                                : "border-border-subtle hover:border-text-secondary/40"
                            }`}
                          >
                            <div className="w-4 h-4 rounded-full mx-auto mb-1" style={{ background: style.color }} />
                            <span className="text-[10px] font-medium">{style.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Email Account Selection */}
                    {emailAccounts.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs text-text-secondary font-semibold mb-2">Send From:</p>
                        <select
                          value={selectedAccount}
                          onChange={(e) => setSelectedAccount(e.target.value)}
                          className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                        >
                          {emailAccounts.map((acct: any) => (
                            <option key={acct.id} value={acct.id}>
                              {acct.email} ({acct.provider})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <Button variant="secondary" onClick={() => setShowEngageModal(false)} disabled={sendingEmail}>Cancel</Button>
                      <Button variant="ai" className="flex-1 justify-center" onClick={confirmSendEmail} disabled={sendingEmail}>
                        <span className={`material-symbols-outlined text-base ${sendingEmail ? "animate-spin" : ""}`}>
                          {sendingEmail ? "progress_activity" : "send"}
                        </span>
                        {sendingEmail ? "Sending..." : "Send Now"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6">
                    <span className="material-symbols-outlined text-4xl text-secondary/40 mb-3 block animate-spin-slow">psychology</span>
                    <p className="text-sm text-text-secondary mb-4">No outreach draft ready yet.</p>
                    <Button variant="primary" onClick={() => setShowEngageModal(false)}>Close</Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Reach Out Modal */}
          {showReachOutModal && (
            <ReachOutModal
              lead={lead}
              onClose={() => setShowReachOutModal(false)}
              onSent={() => {
                setShowReachOutModal(false);
                fetchLead();
              }}
            />
          )}

          {/* Schedule Meeting Modal */}
          {showScheduleModal && (
            <ScheduleMeetingModal
              lead={lead}
              onClose={() => setShowScheduleModal(false)}
            />
          )}

          {/* Email Preview Modal */}
          {showEmailPreviewModal && previewEmailData && (
            <EmailPreviewModal
              isOpen={showEmailPreviewModal}
              onClose={() => setShowEmailPreviewModal(false)}
              subject={previewEmailData.subject}
              body={previewEmailData.body}
              templateStyle={previewEmailData.style}
            />
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
