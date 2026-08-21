"use client";

import { useState, useEffect } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { WorkflowBuilder, type Workflow as BuilderWorkflow } from "@/components/ui/WorkflowBuilder";
import { WorkflowMonitor } from "@/components/ui/WorkflowMonitor";
import { TwitterAutomation } from "@/components/ui/TwitterAutomation";
import { useCachedFetch } from "@/hooks/useCachedFetch";
import { CLIENT_CACHE_KEYS } from "@/lib/client-cache";

interface WorkflowStep {
  id: string;
  stepOrder: number;
  actionType: string;
  name: string;
  description?: string;
  actionConfig: string;
  conditionType?: string;
}

interface Workflow {
  id: string;
  name: string;
  description?: string;
  triggerType: string;
  triggerConfig?: string;
  isActive: boolean;
  isTemplate: boolean;
  templateCategory?: string;
  executionCount: number;
  lastExecutedAt?: string;
  createdAt: string;
  steps: WorkflowStep[];
}

interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  stepCount: number;
  isTemplate: boolean;
}

// Minimal shape used by the "Run Now" lead picker. GET /api/leads returns the
// full lead record; we only read these fields.
interface RunLead {
  id: string;
  name: string;
  email: string;
  company?: string;
}

const triggerTypeLabels: Record<string, string> = {
  new_lead: "New Lead",
  status_change: "Status Change",
  time_based: "Time Based",
  manual: "Manual",
  tag_added: "Tag Added",
};

const actionTypeLabels: Record<string, string> = {
  send_email: "Send Email",
  update_status: "Update Status",
  wait: "Wait",
  condition: "Condition",
  add_tag: "Add Tag",
  notify: "Notify",
  web_request: "Web Request",
  search_twitter: "Search Twitter",
  send_twitter: "Post Tweet",
  send_twitter_dm: "Send Twitter DM",
  follow_twitter: "Follow on Twitter",
  like_twitter: "Like Tweet",
};

const actionTypeIcons: Record<string, string> = {
  send_email: "mail",
  update_status: "swap_horiz",
  wait: "schedule",
  condition: "call_split",
  add_tag: "label",
  notify: "notifications",
  web_request: "api",
  search_twitter: "search",
  send_twitter: "campaign",
  send_twitter_dm: "chat",
  follow_twitter: "person_add",
  like_twitter: "favorite",
};

export default function WorkflowsPage() {
  // Workflows + templates come from the shared stale-while-revalidate cache, so
  // revisiting this page paints the last-known list instantly and refreshes it
  // silently in the background instead of showing a spinner on every navigation.
  // Both datasets ship from one endpoint, so they share one cache entry.
  const {
    data,
    loading,
    refresh: refreshData,
    mutate: mutateData,
  } = useCachedFetch<{ workflows: Workflow[]; templates: Template[] }>(
    CLIENT_CACHE_KEYS.WORKFLOWS,
    "/api/workflows?templates=true",
    {
      ttl: 30000,
      select: (raw) => ({ workflows: raw?.workflows || [], templates: raw?.templates || [] }),
    }
  );
  const workflows = data?.workflows ?? [];
  const templates = data?.templates ?? [];
  // Which section of the Workflows area is showing: the workflow list/builder,
  // or the Twitter automation hub (import followers, capture from search, DM).
  const [activeTab, setActiveTab] = useState<"workflows" | "twitter">("workflows");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  // Optional business-type category, e.g. arriving from onboarding
  // (/workflows?category=restaurant). Pre-filters + opens the template gallery.
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [creatingFromTemplate, setCreatingFromTemplate] = useState(false);
  // The workflow object handed to the builder — an empty shell for "create",
  // or an existing workflow (steps parsed from JSON) for "edit".
  const [builderInitial, setBuilderInitial] = useState<BuilderWorkflow | null>(null);

  // "Run Now" — manual, on-demand execution. The engine runs per-lead, so a
  // manual run has to target specific lead(s); this powers a lead picker rather
  // than a blind "run against everyone" that could fire real emails/DMs at scale.
  const [runWorkflow, setRunWorkflow] = useState<Workflow | null>(null);
  const [pickerLeads, setPickerLeads] = useState<RunLead[]>([]);
  const [leadSearch, setLeadSearch] = useState("");
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [runConfirm, setRunConfirm] = useState<{ workflow: Workflow; leadIds: string[] } | null>(null);
  const [running, setRunning] = useState(false);

  // Read ?category= once on mount (reading window.location avoids wrapping the
  // whole page in a Suspense boundary just for useSearchParams).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    if (category) {
      setCategoryFilter(category);
      setShowTemplates(true);
    }
  }, []);

  // Load leads for the Run-Now picker whenever it opens or the search changes.
  // Debounced so typing doesn't hammer the API; server-side search keeps results
  // correct even past the 100-row cap. Reading leads never consumes credits.
  useEffect(() => {
    if (!runWorkflow) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      setLoadingLeads(true);
      try {
        const q = leadSearch.trim();
        const url = q
          ? `/api/leads?limit=100&search=${encodeURIComponent(q)}`
          : `/api/leads?limit=100`;
        const res = await fetch(url);
        const list = res.ok ? await res.json() : [];
        if (!cancelled) setPickerLeads(Array.isArray(list) ? list : []);
      } catch {
        if (!cancelled) setPickerLeads([]);
      } finally {
        if (!cancelled) setLoadingLeads(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [runWorkflow, leadSearch]);

  const handleActivate = async (workflowId: string, active: boolean) => {
    try {
      const res = await fetch(`/api/workflows/${workflowId}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });

      if (!res.ok) throw new Error("Failed to update");

      mutateData({
        workflows: workflows.map((w) => (w.id === workflowId ? { ...w, isActive: active } : w)),
        templates,
      });

      setToast({
        message: active ? "Workflow activated" : "Workflow deactivated",
        icon: active ? "play_circle" : "pause_circle",
        variant: "success",
      });
    } catch (err) {
      setToast({ message: "Failed to update workflow", icon: "error", variant: "ai" });
    }
  };

  // Open the lead picker for a manual run. Closes the detail modal so the picker
  // is the only thing on screen; the target workflow is held in runWorkflow.
  const openRunPicker = (workflow: Workflow) => {
    setRunWorkflow(workflow);
    setSelectedLeadIds([]);
    setLeadSearch("");
    setPickerLeads([]);
    setSelectedWorkflow(null);
  };

  const toggleLead = (id: string) => {
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Fire the workflow against the chosen leads via the manual-trigger route,
  // which validates org ownership of both the workflow and every lead.
  const doRunWorkflow = async () => {
    if (!runConfirm) return;
    setRunning(true);
    try {
      const res = await fetch("/api/workflows/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId: runConfirm.workflow.id, leadIds: runConfirm.leadIds }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result?.error || "Failed to run workflow");

      const triggered = result?.triggered ?? runConfirm.leadIds.length;
      const failed = Array.isArray(result?.errors) ? result.errors.length : 0;
      setToast(
        failed
          ? { message: `Started on ${triggered} lead(s), ${failed} failed`, icon: "play_circle", variant: "info" }
          : { message: `Workflow started on ${triggered} lead(s)`, icon: "play_circle", variant: "success" }
      );
      refreshData();
      setRunConfirm(null);
      setRunWorkflow(null);
      setSelectedLeadIds([]);
    } catch (err: any) {
      setToast({ message: err?.message || "Failed to run workflow", icon: "error", variant: "ai" });
    } finally {
      setRunning(false);
    }
  };

  const handleDeleteClick = (workflow: Workflow) => {
    setDeleteConfirm({ id: workflow.id, name: workflow.name });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;

    try {
      const res = await fetch(`/api/workflows/${deleteConfirm.id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete");

      mutateData({
        workflows: workflows.filter((w) => w.id !== deleteConfirm.id),
        templates,
      });
      setSelectedWorkflow(null);
      setDeleteConfirm(null);

      setToast({
        message: "Workflow deleted",
        icon: "delete",
        variant: "info",
      });
    } catch (err) {
      setToast({ message: "Failed to delete workflow", icon: "error", variant: "ai" });
    }
  };

  const handleCreateFromTemplate = async (templateId: string) => {
    setCreatingFromTemplate(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromTemplate: templateId }),
      });

      if (!res.ok) throw new Error("Failed to create");

      const newWorkflow = await res.json();
      mutateData({ workflows: [newWorkflow, ...workflows], templates });
      setShowTemplates(false);
      setSelectedTemplate(null);

      setToast({
        message: "Workflow created from template",
        icon: "check_circle",
        variant: "success",
      });
    } catch (err) {
      setToast({ message: "Failed to create workflow", icon: "error", variant: "ai" });
    } finally {
      setCreatingFromTemplate(false);
    }
  };

  // Safely parse a JSON string column into an object for the builder.
  const safeParse = (s?: string | null): any => {
    try {
      return s ? JSON.parse(s) : undefined;
    } catch {
      return undefined;
    }
  };

  const openBuilderForCreate = () => {
    setBuilderInitial({
      name: "",
      description: "",
      triggerType: "new_lead",
      isActive: false,
      leadFilter: { sources: [], statuses: [], industries: [], companySizes: [], tags: [], minIntentScore: 0 },
      leadFilterType: "any",
      steps: [],
    });
    setShowBuilder(true);
  };

  const openBuilderForEdit = (w: Workflow) => {
    setBuilderInitial({
      id: w.id,
      name: w.name,
      description: w.description || "",
      triggerType: w.triggerType as BuilderWorkflow["triggerType"],
      triggerConfig: safeParse(w.triggerConfig) || {},
      isActive: w.isActive,
      leadFilter: (w as any).leadFilter || { sources: [], statuses: [], industries: [], companySizes: [], tags: [], minIntentScore: 0 },
      leadFilterType: ((w as any).leadFilterType as BuilderWorkflow["leadFilterType"]) || "any",
      steps: w.steps.map((s) => ({
        id: s.id,
        stepOrder: s.stepOrder,
        actionType: s.actionType as BuilderWorkflow["steps"][number]["actionType"],
        name: s.name,
        description: s.description,
        actionConfig: safeParse(s.actionConfig) || {},
        conditionType: s.conditionType as BuilderWorkflow["steps"][number]["conditionType"],
      })),
    });
    setSelectedWorkflow(null);
    setShowBuilder(true);
  };

  const handleSaveWorkflow = async (wf: BuilderWorkflow) => {
    const isEdit = !!wf.id;
    try {
      const res = await fetch(isEdit ? `/api/workflows/${wf.id}` : "/api/workflows", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: wf.name,
          description: wf.description,
          triggerType: wf.triggerType,
          triggerConfig: wf.triggerConfig,
          leadFilter: wf.leadFilter,
          leadFilterType: wf.leadFilterType,
          steps: wf.steps,
        }),
      });

      if (!res.ok) throw new Error("Failed to save");

      setShowBuilder(false);
      setBuilderInitial(null);
      refreshData();
      setToast({
        message: isEdit ? "Workflow updated" : "Workflow created",
        icon: "check_circle",
        variant: "success",
      });
    } catch (err) {
      setToast({ message: "Failed to save workflow", icon: "error", variant: "ai" });
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center min-h-[50vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">autorenew</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto animate-fade-in px-3 sm:px-0 pb-20 sm:pb-0">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-6">
        <div>
          <h1 className="text-lg sm:text-headline-xl font-bold tracking-tight">Workflows</h1>
          <p className="text-text-secondary text-xs sm:text-sm mt-0.5 sm:mt-1">
            {activeTab === "workflows"
              ? "Automate your lead nurturing with custom workflows"
              : "Capture and reach leads on X / Twitter"}
          </p>
        </div>
        {activeTab === "workflows" && (
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={openBuilderForCreate}>
              <span className="material-symbols-outlined text-sm">build</span>
              <span className="hidden sm:inline">Builder</span>
            </Button>
            <Button size="sm" onClick={() => setShowTemplates(true)}>
              <span className="material-symbols-outlined text-sm">add</span>
              <span className="hidden sm:inline">New Workflow</span>
            </Button>
          </div>
        )}
      </div>

      {/* Section tabs */}
      <div className="flex items-center gap-1 mb-4 sm:mb-6 border-b border-border-subtle">
        <button
          onClick={() => setActiveTab("workflows")}
          className={`relative px-3 sm:px-4 py-2.5 text-sm font-medium transition-colors -mb-px ${
            activeTab === "workflows"
              ? "text-text-primary border-b-2 border-secondary"
              : "text-text-secondary hover:text-text-primary border-b-2 border-transparent"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">account_tree</span>
            Workflows
          </span>
        </button>
        <button
          onClick={() => setActiveTab("twitter")}
          className={`relative px-3 sm:px-4 py-2.5 text-sm font-medium transition-colors -mb-px ${
            activeTab === "twitter"
              ? "text-text-primary border-b-2 border-secondary"
              : "text-text-secondary hover:text-text-primary border-b-2 border-transparent"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">public</span>
            Twitter Automation
          </span>
        </button>
      </div>

      {activeTab === "twitter" ? (
        <TwitterAutomation />
      ) : (
      <>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-8">
        <GlassCard className="flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-4 p-3 sm:p-5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-secondary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-secondary-light text-lg sm:text-xl">account_tree</span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[10px] sm:text-xs text-text-secondary uppercase tracking-wider font-semibold">Total</p>
            <p className="text-lg sm:text-2xl font-bold">{workflows.length}</p>
          </div>
        </GlassCard>
        <GlassCard className="flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-4 p-3 sm:p-5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-tertiary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-tertiary text-lg sm:text-xl">play_circle</span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[10px] sm:text-xs text-text-secondary uppercase tracking-wider font-semibold">Active</p>
            <p className="text-lg sm:text-2xl font-bold">{workflows.filter((w) => w.isActive).length}</p>
          </div>
        </GlassCard>
        <GlassCard className="flex flex-col sm:flex-row items-center sm:items-center gap-1 sm:gap-4 p-3 sm:p-5">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-primary/15 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-lg sm:text-xl">task_alt</span>
          </div>
          <div className="text-center sm:text-left">
            <p className="text-[10px] sm:text-xs text-text-secondary uppercase tracking-wider font-semibold">Runs</p>
            <p className="text-lg sm:text-2xl font-bold">{workflows.reduce((sum, w) => sum + w.executionCount, 0)}</p>
          </div>
        </GlassCard>
      </div>

      {/* Workflows List */}
      {workflows.length === 0 ? (
        <GlassCard className="text-center py-12">
          <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">account_tree</span>
          <h3 className="text-lg font-semibold mb-2">No workflows yet</h3>
          <p className="text-text-secondary mb-4">Create your first workflow from a template</p>
          <Button onClick={() => setShowTemplates(true)}>
            <span className="material-symbols-outlined text-base">add</span>
            Create Workflow
          </Button>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workflows.map((workflow) => (
            <GlassCard
              key={workflow.id}
              className={`cursor-pointer hover:border-secondary/30 transition-colors ${selectedWorkflow?.id === workflow.id ? "border-secondary" : ""}`}
              onClick={() => setSelectedWorkflow(workflow)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${workflow.isActive ? "bg-tertiary/15 text-tertiary" : "bg-surface-container-highest text-text-secondary"}`}>
                    <span className="material-symbols-outlined">account_tree</span>
                  </div>
                  <div>
                    <h3 className="font-semibold">{workflow.name}</h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`w-2 h-2 rounded-full ${workflow.isActive ? "bg-tertiary shadow-[0_0_8px_rgba(16,185,129,0.6)]" : "bg-text-secondary"}`} />
                      <span className="text-xs text-text-secondary">{workflow.isActive ? "Active" : "Inactive"}</span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-sm text-text-secondary mb-3 line-clamp-2">{workflow.description || "No description"}</p>

              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs bg-surface-container px-2 py-1 rounded-full">
                  {triggerTypeLabels[workflow.triggerType] || workflow.triggerType}
                </span>
                <span className="text-xs bg-surface-container px-2 py-1 rounded-full">
                  {workflow.steps.length} steps
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-text-secondary">
                <span>{workflow.executionCount} executions</span>
                <span>{workflow.lastExecutedAt ? formatTimeAgo(workflow.lastExecutedAt) : "Never run"}</span>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Workflow Detail Modal */}
      {selectedWorkflow && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedWorkflow(null)}>
          <GlassCard className="w-full max-w-2xl max-h-[80vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold">{selectedWorkflow.name}</h2>
                <p className="text-sm text-text-secondary">{selectedWorkflow.description}</p>
              </div>
              <button onClick={() => setSelectedWorkflow(null)} className="text-text-secondary hover:text-text-primary">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="flex items-center gap-2 mb-4">
              <span className={`px-2 py-1 rounded-full text-xs ${selectedWorkflow.isActive ? "bg-tertiary/15 text-tertiary" : "bg-surface-container text-text-secondary"}`}>
                {selectedWorkflow.isActive ? "Active" : "Inactive"}
              </span>
              <span className="text-xs bg-surface-container px-2 py-1 rounded-full">
                {triggerTypeLabels[selectedWorkflow.triggerType]}
              </span>
            </div>

            {selectedWorkflow.triggerType === "manual" && (
              <p className="text-xs text-text-secondary mb-4 -mt-1 flex items-start gap-1">
                <span className="material-symbols-outlined text-sm">info</span>
                <span>Manual workflows don&apos;t run automatically — use <span className="font-medium text-text-primary">Run Now</span> to run this on specific leads.</span>
              </p>
            )}

            {/* Steps */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold mb-3">Workflow Steps</h3>
              <div className="space-y-2">
                {selectedWorkflow.steps.map((step, index) => (
                  <div key={step.id} className="flex items-center gap-3 bg-surface-container/50 rounded-lg p-3">
                    <div className="w-8 h-8 rounded-full bg-secondary/15 flex items-center justify-center text-sm font-bold text-secondary-light">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm text-text-secondary">
                          {actionTypeIcons[step.actionType] || "settings"}
                        </span>
                        <span className="font-medium">{step.name || actionTypeLabels[step.actionType]}</span>
                      </div>
                      {step.description && (
                        <p className="text-xs text-text-secondary">{step.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => openRunPicker(selectedWorkflow)}>
                <span className="material-symbols-outlined text-base">play_arrow</span>
                Run Now
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleActivate(selectedWorkflow.id, !selectedWorkflow.isActive)}
              >
                <span className="material-symbols-outlined text-base">
                  {selectedWorkflow.isActive ? "pause" : "bolt"}
                </span>
                {selectedWorkflow.isActive ? "Deactivate" : "Activate"}
              </Button>
              <Button variant="secondary" onClick={() => openBuilderForEdit(selectedWorkflow)}>
                <span className="material-symbols-outlined text-base">edit</span>
                Edit
              </Button>
              <Button variant="secondary" onClick={() => handleDeleteClick(selectedWorkflow)} className="!bg-red-500/10 !text-red-400 hover:!bg-red-500/20">
                <span className="material-symbols-outlined text-base">delete</span>
                Delete
              </Button>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Templates Modal */}
      {showTemplates && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => { setShowTemplates(false); setSelectedTemplate(null); }}>
          <GlassCard className="w-full max-w-3xl max-h-[80vh] overflow-auto flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-xl font-bold">Create Workflow</h2>
                <p className="text-sm text-text-secondary">
                  {categoryFilter && templates.some((t) => t.category === categoryFilter)
                    ? "Templates matched to your business type"
                    : "Pick a template, then click Use Template to start"}
                </p>
              </div>
              <button onClick={() => { setShowTemplates(false); setSelectedTemplate(null); }} className="text-text-secondary hover:text-text-primary">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {categoryFilter && templates.some((t) => t.category === categoryFilter) && (
              <button
                onClick={() => setCategoryFilter(null)}
                className="mb-4 inline-flex items-center gap-1 text-xs text-primary hover:text-primary-light transition-colors self-start"
              >
                <span className="material-symbols-outlined text-sm">filter_alt_off</span>
                Show all templates
              </button>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {/* Filter to the business-type category when it has matches; otherwise
                  fall back to showing everything so the gallery is never empty. */}
              {(categoryFilter && templates.some((t) => t.category === categoryFilter)
                ? templates.filter((t) => t.category === categoryFilter)
                : templates
              ).map((template) => {
                const isSelected = selectedTemplate === template.id;
                return (
                  <GlassCard
                    key={template.id}
                    className={`cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "hover:border-secondary/30"
                    }`}
                    onClick={() => setSelectedTemplate(isSelected ? null : template.id)}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isSelected ? "bg-primary/20" : "bg-secondary/15"}`}>
                        <span className={`material-symbols-outlined ${isSelected ? "text-primary" : "text-secondary-light"}`}>
                          {isSelected ? "check_circle" : "description"}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">{template.name}</h3>
                        <span className="text-xs text-text-secondary">{template.stepCount} steps</span>
                      </div>
                    </div>
                    <p className="text-sm text-text-secondary">{template.description}</p>
                    <div className="mt-3">
                      <span className="text-xs bg-primary/15 text-primary px-2 py-1 rounded-full capitalize">
                        {template.category}
                      </span>
                    </div>
                  </GlassCard>
                );
              })}
            </div>

            {/* Footer with Use Template action */}
            <div className="flex items-center justify-between gap-3 mt-6 pt-4 border-t border-border-subtle sticky bottom-0 bg-surface-container/80 backdrop-blur">
              <p className="text-xs text-text-secondary">
                {selectedTemplate ? "Ready to create your workflow" : "Select a template above to continue"}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => { setShowTemplates(false); setSelectedTemplate(null); }}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!selectedTemplate || creatingFromTemplate}
                  onClick={() => selectedTemplate && handleCreateFromTemplate(selectedTemplate)}
                >
                  {creatingFromTemplate ? (
                    <><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span> Creating...</>
                  ) : (
                    <><span className="material-symbols-outlined text-sm">add</span> Use Template</>
                  )}
                </Button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirm}
        title="Delete Workflow"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirm(null)}
      />

      {/* Run Now — lead picker */}
      {runWorkflow && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setRunWorkflow(null)}>
          <GlassCard className="w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-1">
              <div className="pr-2">
                <h2 className="text-lg font-bold">
                  Run <span className="text-secondary-light">{runWorkflow.name}</span>
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  Pick the leads to run this on now. This may send real emails or Twitter DMs.
                </p>
              </div>
              <button onClick={() => setRunWorkflow(null)} className="text-text-secondary hover:text-text-primary shrink-0">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="relative my-3">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-base pointer-events-none">search</span>
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search leads by name, email, or company"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary placeholder:text-text-secondary focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              />
            </div>

            <div className="flex-1 overflow-auto -mx-1 px-1 min-h-[8rem]">
              {loadingLeads ? (
                <div className="flex items-center justify-center py-10">
                  <span className="material-symbols-outlined animate-spin text-2xl text-primary">progress_activity</span>
                </div>
              ) : pickerLeads.length === 0 ? (
                <div className="text-center py-10 text-text-secondary text-sm">
                  <span className="material-symbols-outlined text-3xl mb-2 block">person_off</span>
                  {leadSearch.trim() ? "No leads match your search" : "No leads yet"}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {pickerLeads.map((lead) => {
                    const checked = selectedLeadIds.includes(lead.id);
                    return (
                      <label
                        key={lead.id}
                        className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${checked ? "border-primary bg-primary/10" : "border-border-subtle hover:border-secondary/40"}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLead(lead.id)}
                          className="text-primary focus:ring-primary bg-surface-container border-border-subtle rounded"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{lead.name || lead.email}</p>
                          <p className="text-xs text-text-secondary truncate">
                            {lead.email}{lead.company ? ` · ${lead.company}` : ""}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-border-subtle">
              <span className="text-xs text-text-secondary">{selectedLeadIds.length} selected</span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setRunWorkflow(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={selectedLeadIds.length === 0}
                  onClick={() => runWorkflow && setRunConfirm({ workflow: runWorkflow, leadIds: selectedLeadIds })}
                >
                  <span className="material-symbols-outlined text-sm">play_arrow</span>
                  Run on {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? "" : "s"}
                </Button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Run confirmation */}
      <ConfirmModal
        isOpen={!!runConfirm}
        title="Run workflow now"
        message={
          runConfirm
            ? `Run "${runConfirm.workflow.name}" on ${runConfirm.leadIds.length} lead${runConfirm.leadIds.length === 1 ? "" : "s"} now? This may send real emails or Twitter DMs.`
            : ""
        }
        confirmLabel="Run Now"
        cancelLabel="Cancel"
        variant="info"
        loading={running}
        onConfirm={doRunWorkflow}
        onCancel={() => setRunConfirm(null)}
      />

      {/* Workflow Builder Modal */}
      {showBuilder && builderInitial && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => { setShowBuilder(false); setBuilderInitial(null); }}>
          <GlassCard className="w-full max-w-4xl max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <WorkflowBuilder
              workflow={builderInitial}
              onSave={handleSaveWorkflow}
              onCancel={() => { setShowBuilder(false); setBuilderInitial(null); }}
            />
          </GlassCard>
        </div>
      )}
      </>
      )}
    </div>
  );
}

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}