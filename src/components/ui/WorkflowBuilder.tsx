"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { GlassCard } from "./GlassCard";
import { Button } from "./Button";
import { Toast } from "./Toast";

// ── Types ──────────────────────────────────────────────────────────────────────

export type TriggerType = 'new_lead' | 'status_change' | 'time_based' | 'manual' | 'tag_added';
export type ActionType = 'send_email' | 'update_status' | 'wait' | 'condition' | 'add_tag' | 'notify' | 'web_request' | 'search_twitter' | 'send_twitter' | 'send_twitter_dm' | 'follow_twitter' | 'like_twitter';

export interface WorkflowStep {
  id: string;
  stepOrder: number;
  actionType: ActionType;
  name: string;
  description?: string;
  actionConfig: any;
  conditionType?: 'if' | 'else_if' | 'else' | 'end_if';
}

export interface Workflow {
  id?: string;
  name: string;
  description?: string;
  triggerType: TriggerType;
  triggerConfig?: any;
  isActive: boolean;
  leadFilter?: any;
  leadFilterType?: 'any' | 'all';
  steps: WorkflowStep[];
}

export interface WorkflowTemplateCategory {
  key: string;
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface WorkflowTemplate {
  key: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  useCases: string[];
  steps: WorkflowTemplateStep[];
  defaultTriggerType: TriggerType;
  defaultLeadFilter?: any;
}

export interface WorkflowTemplateStep {
  stepOrder: number;
  actionType: ActionType;
  name: string;
  description?: string;
  actionConfig: any;
}

// ── Constants ──────────────────────────────────────────────────────────────────

const ACTION_TYPES: { type: ActionType; label: string; icon: string; description: string }[] = [
  { type: 'send_email', label: 'Send Email', icon: 'mail', description: 'Send an email to the lead' },
  { type: 'update_status', label: 'Update Status', icon: 'swap_horiz', description: 'Update lead pipeline stage' },
  { type: 'wait', label: 'Wait', icon: 'schedule', description: 'Pause workflow for a duration' },
  { type: 'condition', label: 'Condition', icon: 'call_split', description: 'Add conditional logic' },
  { type: 'add_tag', label: 'Add Tag', icon: 'label', description: 'Add a tag to the lead' },
  { type: 'notify', label: 'Notify', icon: 'notifications', description: 'Create a notification' },
  { type: 'web_request', label: 'Web Request', icon: 'api', description: 'Make an HTTP request' },
  { type: 'search_twitter', label: 'Search Twitter', icon: 'search', description: 'Search for leads on Twitter' },
  { type: 'send_twitter', label: 'Post Tweet', icon: 'campaign', description: 'Post a tweet from your account' },
  { type: 'send_twitter_dm', label: 'Send Twitter DM', icon: 'chat', description: 'Send a direct message on Twitter' },
  { type: 'follow_twitter', label: 'Follow on Twitter', icon: 'person_add', description: 'Follow a user on Twitter' },
  { type: 'like_twitter', label: 'Like Tweet', icon: 'favorite', description: 'Like a tweet on Twitter' },
];

const TRIGGER_TYPES: { type: TriggerType; label: string; description: string }[] = [
  { type: 'new_lead', label: 'New Lead', description: 'Trigger when a new lead is created' },
  { type: 'status_change', label: 'Status Change', description: 'Trigger when lead status changes' },
  { type: 'time_based', label: 'Time Based', description: 'Trigger on a schedule' },
  { type: 'manual', label: 'Manual', description: 'Trigger manually via API' },
  { type: 'tag_added', label: 'Tag Added', description: 'Trigger when a tag is added' },
];

const TEMPLATE_CATEGORIES: WorkflowTemplateCategory[] = [
  { key: 'gym_fitness', name: 'Gym & Fitness', icon: 'fitness_center', color: '#10B981', description: 'Membership management, renewals, and member engagement' },
  { key: 'restaurant', name: 'Restaurant', icon: 'restaurant', color: '#F59E0B', description: 'Reservations, events, and customer feedback' },
  { key: 'real_estate', name: 'Real Estate', icon: 'home', color: '#3B82F6', description: 'Buyer and seller journey automation' },
  { key: 'ecommerce', name: 'E-commerce', icon: 'shopping_cart', color: '#8B5CF6', description: 'Cart recovery, post-purchase, and loyalty' },
  { key: 'consulting', name: 'Consulting', icon: 'business_center', color: '#EC4899', description: 'Lead nurturing and client onboarding' },
  { key: 'saas', name: 'SaaS & Technology', icon: 'cloud', color: '#06B6D4', description: 'Trial conversion and user onboarding' },
  { key: 'healthcare', name: 'Healthcare', icon: 'medical_services', color: '#EF4444', description: 'Appointment reminders and patient care' },
  { key: 'education', name: 'Education', icon: 'school', color: '#F97316', description: 'Course enrollment and student engagement' },
];

// Option sets for the per-step configuration editor. These mirror exactly what
// the server-side action handlers accept (see src/lib/workflow-engine.ts).
const PIPELINE_STAGES: { value: string; label: string }[] = [
  { value: 'INBOUND', label: 'Inbound' },
  { value: 'AI_QUALIFYING', label: 'AI Qualifying' },
  { value: 'HIGH_INTENT', label: 'High Intent' },
  { value: 'READY_FOR_HUMAN', label: 'Ready for Human' },
  { value: 'CLOSED_WON', label: 'Closed Won' },
  { value: 'CLOSED_LOST', label: 'Closed Lost' },
];
const WAIT_UNITS = ['minutes', 'hours', 'days'];
const CONDITION_OPERATORS: { value: string; label: string }[] = [
  { value: 'equals', label: 'equals' },
  { value: 'not_equals', label: 'does not equal' },
  { value: 'contains', label: 'contains' },
  { value: 'greater_than', label: 'greater than' },
  { value: 'less_than', label: 'less than' },
];
// Only 'if' triggers the skip-to-matching-end_if branch in the engine; the
// others are structural markers that close/branch the block.
const CONDITION_TYPES: { value: 'if' | 'else_if' | 'else' | 'end_if'; label: string; hint: string }[] = [
  { value: 'if', label: 'If (start block)', hint: 'When the test is false, steps are skipped to the matching End If.' },
  { value: 'else_if', label: 'Else If', hint: 'An alternative branch inside an If block.' },
  { value: 'else', label: 'Else', hint: 'The fallback branch inside an If block.' },
  { value: 'end_if', label: 'End If', hint: 'Closes the If block opened above.' },
];
const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

// ── Workflow Builder Component ────────────────────────────────────────────────

export function WorkflowBuilder({
  workflow,
  onSave,
  onCancel,
}: {
  workflow?: Workflow;
  onSave: (workflow: Workflow) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(workflow?.name || '');
  const [description, setDescription] = useState(workflow?.description || '');
  const [triggerType, setTriggerType] = useState<TriggerType>(workflow?.triggerType || 'new_lead');
  const [triggerConfig, setTriggerConfig] = useState(workflow?.triggerConfig || {});
  const [steps, setSteps] = useState<WorkflowStep[]>(workflow?.steps || []);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [draggedStep, setDraggedStep] = useState<WorkflowStep | null>(null);
  const [showAddStepMenu, setShowAddStepMenu] = useState(false);
  const [newStepPosition, setNewStepPosition] = useState<number | null>(null);
  const [leadFilter, setLeadFilter] = useState(workflow?.leadFilter || {
    sources: [],
    statuses: [],
    industries: [],
    companySizes: [],
    tags: [],
    minIntentScore: 0,
  });
  const [leadFilterType, setLeadFilterType] = useState(workflow?.leadFilterType || 'any');
  
  // Template browser state
  const [showTemplateBrowser, setShowTemplateBrowser] = useState(!workflow && steps.length === 0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // Step configuration modal — a single editor used for EVERY action type.
  // `configDraft` holds the working actionConfig; `conditionTypeDraft` edits the
  // step-level conditionType column; the two JSON text fields back web_request.
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedStep, setSelectedStep] = useState<WorkflowStep | null>(null);
  const [configDraft, setConfigDraft] = useState<any>({});
  const [conditionTypeDraft, setConditionTypeDraft] = useState<'if' | 'else_if' | 'else' | 'end_if'>('if');
  const [headersText, setHeadersText] = useState(''); // web_request headers, edited as JSON
  const [bodyText, setBodyText] = useState('');        // web_request body_data, edited as JSON

  // Fetch templates from API
  const fetchTemplates = useCallback(async (category?: string) => {
    setLoadingTemplates(true);
    try {
      const url = category 
        ? `/api/workflows/templates?category=${category}`
        : '/api/workflows/templates';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates || []);
      }
    } catch (err) {
      console.error('Failed to fetch templates:', err);
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  // Load templates when category changes
  useEffect(() => {
    if (showTemplateBrowser) {
      fetchTemplates(selectedCategory || undefined);
    }
  }, [showTemplateBrowser, selectedCategory, fetchTemplates]);

  // Apply template to workflow
  const handleApplyTemplate = (template: WorkflowTemplate) => {
    setName(template.name);
    setDescription(template.description);
    setTriggerType(template.defaultTriggerType);
    if (template.defaultLeadFilter) {
      setLeadFilter(template.defaultLeadFilter);
    }
    // Convert template steps to workflow steps
    const workflowSteps: WorkflowStep[] = template.steps.map((step, index) => ({
      id: `step_${Date.now()}_${index}`,
      stepOrder: step.stepOrder,
      actionType: step.actionType,
      name: step.name,
      description: step.description,
      actionConfig: step.actionConfig,
    }));
    setSteps(workflowSteps);
    setShowTemplateBrowser(false);
    showToast(`Applied "${template.name}" template`, 'check_circle', 'success');
  };

  // Auto-generate step names
  useEffect(() => {
    if (workflow?.steps) {
      setSteps(workflow.steps);
    }
  }, [workflow]);

  const showToast = (message: string, icon: string, variant: "success" | "info" | "ai" = "success") => {
    setToast({ message, icon, variant });
    setTimeout(() => setToast(null), 3000);
  };

  const handleAddStep = (actionType: ActionType) => {
    const newStep: WorkflowStep = {
      id: `step_${Date.now()}`,
      stepOrder: steps.length,
      actionType,
      name: ACTION_TYPES.find(a => a.type === actionType)?.label || actionType,
      description: ACTION_TYPES.find(a => a.type === actionType)?.description || '',
      actionConfig: {},
    };

    setSteps([...steps, newStep]);
    setShowAddStepMenu(false);
    showToast('Step added', 'add_circle', 'success');
  };

  const handleUpdateStep = (stepId: string, updates: Partial<WorkflowStep>) => {
    setSteps(steps.map(step => 
      step.id === stepId ? { ...step, ...updates } : step
    ));
  };

  const handleDeleteStep = (stepId: string) => {
    setSteps(steps.filter(step => step.id !== stepId).map((step, index) => ({
      ...step,
      stepOrder: index,
    })));
    showToast('Step deleted', 'delete', 'info');
  };

  const handleMoveStep = (dragIndex: number, hoverIndex: number) => {
    if (dragIndex === hoverIndex) return;

    const newSteps = [...steps];
    const draggedStep = newSteps[dragIndex];
    newSteps.splice(dragIndex, 1);
    newSteps.splice(hoverIndex, 0, draggedStep);

    // Update step orders
    setSteps(newSteps.map((step, index) => ({
      ...step,
      stepOrder: index,
    })));
  };

  const handleDragStart = (e: React.DragEvent, step: WorkflowStep, index: number) => {
    setDraggedStep(step);
    e.dataTransfer.effectAllowed = 'move';
    // Hide the dragged element
    (e.target as HTMLElement).style.opacity = '0.5';
  };

  const handleDragEnd = (e: React.DragEvent) => {
    (e.target as HTMLElement).style.opacity = '1';
    setDraggedStep(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (!draggedStep) return;

    const dragIndex = steps.findIndex(s => s.id === draggedStep.id);
    if (dragIndex === -1) return;

    handleMoveStep(dragIndex, targetIndex);
  };

  const handleSave = () => {
    if (!name.trim()) {
      showToast('Workflow name is required', 'warning', 'ai');
      return;
    }

    if (steps.length === 0) {
      showToast('At least one step is required', 'warning', 'ai');
      return;
    }

    onSave({
      id: workflow?.id,
      name,
      description,
      triggerType,
      triggerConfig,
      isActive: workflow?.isActive ?? false,
      leadFilter,
      leadFilterType,
      steps,
    });
    showToast('Workflow saved', 'check_circle', 'success');
  };

  // ── Step configuration (all action types) ─────────────────────────────────
  // Open the editor for any step, seeding the draft from its stored config.
  const openStepConfig = (step: WorkflowStep) => {
    setSelectedStep(step);
    setConfigDraft({ ...(step.actionConfig || {}) });
    setConditionTypeDraft((step.conditionType as any) || 'if');
    // web_request stores headers/body as objects — surface them as editable JSON.
    setHeadersText(step.actionConfig?.headers ? JSON.stringify(step.actionConfig.headers, null, 2) : '');
    setBodyText(step.actionConfig?.body_data ? JSON.stringify(step.actionConfig.body_data, null, 2) : '');
    setShowConfigModal(true);
  };

  const setField = (key: string, value: any) =>
    setConfigDraft((prev: any) => ({ ...prev, [key]: value }));

  // Persist ONLY the keys the workflow engine actually reads for each action
  // type, so stored configs stay clean and match the server-side handlers.
  const saveStepConfig = () => {
    if (!selectedStep) return;
    const c = configDraft || {};
    let actionConfig: any = {};
    const updates: Partial<WorkflowStep> = {};

    switch (selectedStep.actionType) {
      case 'send_email':
        actionConfig = { subject: c.subject || '', body: c.body || '' };
        break;
      case 'update_status':
        if (!c.newStatus) { showToast('Choose a pipeline stage', 'warning', 'ai'); return; }
        actionConfig = { newStatus: c.newStatus };
        break;
      case 'wait':
        actionConfig = { duration: Number(c.duration) || 1, unit: c.unit || 'hours' };
        break;
      case 'condition':
        if (!c.field) { showToast('Condition needs a field', 'warning', 'ai'); return; }
        actionConfig = { field: c.field, operator: c.operator || 'equals', value: c.value ?? '' };
        updates.conditionType = conditionTypeDraft;
        break;
      case 'add_tag':
        if (!c.tagName) { showToast('Tag name is required', 'warning', 'ai'); return; }
        actionConfig = { tagName: c.tagName };
        break;
      case 'notify':
        actionConfig = {
          notificationTitle: c.notificationTitle || 'Workflow notification',
          notificationMessage: c.notificationMessage || '',
        };
        break;
      case 'web_request': {
        if (!c.url) { showToast('Request URL is required', 'warning', 'ai'); return; }
        actionConfig = { url: c.url, method: c.method || 'POST' };
        if (headersText.trim()) {
          try { actionConfig.headers = JSON.parse(headersText); }
          catch { showToast('Headers must be valid JSON', 'warning', 'ai'); return; }
        }
        if (bodyText.trim()) {
          try { actionConfig.body_data = JSON.parse(bodyText); }
          catch { showToast('Body must be valid JSON', 'warning', 'ai'); return; }
        }
        break;
      }
      case 'search_twitter':
        if (!c.query) { showToast('Search query is required', 'warning', 'ai'); return; }
        actionConfig = { query: c.query, maxResults: Number(c.maxResults) || 10 };
        break;
      case 'send_twitter':
        if (!c.tweetText) { showToast('Tweet text is required', 'warning', 'ai'); return; }
        actionConfig = { tweetText: c.tweetText };
        break;
      case 'send_twitter_dm':
        if (!c.message) { showToast('DM message is required', 'warning', 'ai'); return; }
        actionConfig = { username: c.username || '', message: c.message };
        break;
      case 'follow_twitter':
        actionConfig = { username: c.username || '' };
        break;
      case 'like_twitter':
        if (!c.tweetId) { showToast('Tweet ID is required', 'warning', 'ai'); return; }
        actionConfig = { tweetId: c.tweetId };
        break;
      default:
        actionConfig = { ...c };
    }

    handleUpdateStep(selectedStep.id, { actionConfig, ...updates });
    setShowConfigModal(false);
    setSelectedStep(null);
    showToast('Step configured', 'check_circle', 'success');
  };

  // A short human summary of a step's current config, shown on each row so the
  // pre-built (template) workflows are legible at a glance.
  const stepConfigSummary = (step: WorkflowStep): string => {
    const c = step.actionConfig || {};
    const clip = (v: string, n = 60) => (v && v.length > n ? `${v.slice(0, n)}…` : v || '');
    switch (step.actionType) {
      case 'send_email': return c.subject ? `Subject: ${clip(c.subject)}` : 'No subject set yet';
      case 'update_status': return c.newStatus ? `Set stage → ${PIPELINE_STAGES.find(s => s.value === c.newStatus)?.label || c.newStatus}` : 'No stage chosen yet';
      case 'wait': return `Wait ${c.duration ?? 1} ${c.unit || 'hours'}`;
      case 'condition': {
        const role = step.conditionType && step.conditionType !== 'if' ? ` [${step.conditionType}]` : '';
        return c.field ? `If ${c.field} ${c.operator || 'equals'} ${c.value ?? ''}${role}` : 'No condition set yet';
      }
      case 'add_tag': return c.tagName ? `Add tag "${c.tagName}"` : 'No tag set yet';
      case 'notify': return clip(c.notificationTitle || 'Workflow notification');
      case 'web_request': return c.url ? `${c.method || 'POST'} ${clip(c.url, 48)}` : 'No URL set yet';
      case 'search_twitter': return c.query ? `Search: ${clip(c.query, 48)}` : 'No query set yet';
      case 'send_twitter': return c.tweetText ? clip(c.tweetText, 50) : 'No tweet text yet';
      case 'send_twitter_dm': return c.message ? `DM: ${clip(c.message, 46)}` : 'No message set yet';
      case 'follow_twitter': return c.username ? `Follow @${String(c.username).replace(/^@/, '')}` : "Follows the lead's handle";
      case 'like_twitter': return c.tweetId ? `Like tweet ${c.tweetId}` : 'No tweet ID set yet';
      default: return '';
    }
  };

  // Shared field styles for the step configuration modal.
  const inputCls = "w-full px-3 py-2 rounded-lg border border-border-subtle bg-surface-container text-sm text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50";
  const labelCls = "block text-xs text-text-secondary font-medium mb-1.5";
  const hintCls = "text-xs text-text-secondary mt-1";

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-headline-xl font-bold tracking-tight">
            {workflow ? 'Edit Workflow' : 'Create Workflow'}
          </h1>
          <p className="text-text-secondary text-sm mt-1">
            Build automated workflows to nurture your leads
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <span className="material-symbols-outlined text-base">save</span>
            Save Workflow
          </Button>
        </div>
      </div>

      {/* Template Browser */}
      {showTemplateBrowser && (
        <GlassCard className="p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">dashboard</span>
              Choose a Template
            </h2>
            <Button variant="secondary" onClick={() => setShowTemplateBrowser(false)}>
              <span className="material-symbols-outlined text-base">close</span>
              Skip
            </Button>
          </div>
          
          <p className="text-sm text-text-secondary mb-4">
            Start with a pre-built template or create from scratch. Templates can be customized after selection.
          </p>

          {/* Category Selection */}
          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                selectedCategory === null
                  ? 'bg-primary text-white'
                  : 'bg-surface-container border border-border-subtle hover:border-primary'
              }`}
            >
              All Categories
            </button>
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                onClick={() => setSelectedCategory(cat.key)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
                  selectedCategory === cat.key
                    ? 'bg-primary text-white'
                    : 'bg-surface-container border border-border-subtle hover:border-primary'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{cat.icon}</span>
                {cat.name}
              </button>
            ))}
          </div>

          {/* Templates Grid */}
          {loadingTemplates ? (
            <div className="flex items-center justify-center py-12">
              <span className="material-symbols-outlined animate-spin text-3xl text-primary">progress_activity</span>
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-8 border-2 border-dashed border-border-subtle rounded-lg">
              <span className="material-symbols-outlined text-4xl text-text-secondary mb-2">folder_open</span>
              <p className="text-text-secondary">No templates found for this category</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map((template) => (
                <div
                  key={template.key}
                  className="p-4 rounded-lg border border-border-subtle hover:border-primary cursor-pointer transition-all hover:shadow-lg"
                  onClick={() => handleApplyTemplate(template)}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${template.color}20` }}
                    >
                      <span className="material-symbols-outlined" style={{ color: template.color }}>
                        {template.icon}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-sm">{template.name}</h3>
                      <p className="text-xs text-text-secondary mt-1 line-clamp-2">{template.description}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs bg-surface-container px-2 py-0.5 rounded-full text-text-secondary">
                          {template.steps.length} steps
                        </span>
                        {template.useCases.slice(0, 2).map((useCase, i) => (
                          <span key={i} className="text-xs bg-surface-container px-2 py-0.5 rounded-full text-text-secondary">
                            {useCase}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {/* Workflow Settings */}
      <GlassCard className="p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">settings</span>
          Workflow Settings
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Workflow Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Welcome Sequence"
              className="w-full px-4 py-2 rounded-lg border border-border-subtle bg-surface-container text-text-primary focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this workflow does..."
              rows={2}
              className="w-full px-4 py-2 rounded-lg border border-border-subtle bg-surface-container text-text-primary focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Trigger Type</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {TRIGGER_TYPES.map((t) => (
                <div
                  key={t.type}
                  onClick={() => setTriggerType(t.type)}
                  className={`cursor-pointer rounded-lg p-3 border transition-all ${
                    triggerType === t.type
                      ? 'border-primary bg-primary/5'
                      : 'border-border-subtle hover:border-text-secondary'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary">
                      {t.type === 'new_lead' ? 'person_add'
                       : t.type === 'status_change' ? 'swap_horiz'
                       : t.type === 'time_based' ? 'schedule'
                       : t.type === 'manual' ? 'play_arrow'
                       : 'label'}
                    </span>
                    <span className="font-medium">{t.label}</span>
                  </div>
                  <p className="text-xs text-text-secondary mt-1">{t.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Lead Filter Configuration */}
      <GlassCard className="p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">filter_alt</span>
          Lead Filter
        </h2>
        <p className="text-sm text-text-secondary mb-4">
          Define which leads this workflow applies to. Only leads matching these criteria will trigger the workflow.
        </p>

        <div className="space-y-4">
          {/* Filter Type */}
          <div>
            <label className="block text-sm font-medium mb-2">Filter Logic</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="filterType"
                  checked={leadFilterType === 'any'}
                  onChange={() => setLeadFilterType('any')}
                  className="text-primary focus:ring-primary bg-surface-container border-border-subtle"
                />
                <span className="text-sm">Any filter (OR logic) - Lead matches if ANY criteria is met</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="filterType"
                  checked={leadFilterType === 'all'}
                  onChange={() => setLeadFilterType('all')}
                  className="text-primary focus:ring-primary bg-surface-container border-border-subtle"
                />
                <span className="text-sm">All filters (AND logic) - Lead must match ALL criteria</span>
              </label>
            </div>
          </div>

          {/* Sources */}
          <div>
            <label className="block text-sm font-medium mb-2">Lead Sources</label>
            <div className="flex flex-wrap gap-2">
              {['WEB_FORM', 'CAMPAIGN', 'LINKEDIN', 'REFERRAL', 'CONFERENCE', 'COLD_OUTREACH', 'WEBHOOK', 'MAKE_COM', 'API', 'FACEBOOK_ADS', 'INSTAGRAM_ADS', 'GOOGLE_ADS', 'LINKEDIN_ADS', 'CHAT_WIDGET', 'EMAIL_INBOUND', 'LINKEDIN_ORGANIC', 'OTHER'].map((source) => (
                <label key={source} className="flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-full border border-border-subtle hover:border-primary transition-colors">
                  <input
                    type="checkbox"
                    checked={leadFilter.sources?.includes(source)}
                  onChange={(e) => {
                      const sources = e.target.checked
                        ? [...(leadFilter.sources || []), source]
                        : leadFilter.sources?.filter((s: string) => s !== source);
                      setLeadFilter({ ...leadFilter, sources });
                    }}
                    className="text-primary focus:ring-primary bg-surface-container border-border-subtle"
                  />
                  <span className="text-xs font-medium">{source.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Statuses */}
          <div>
            <label className="block text-sm font-medium mb-2">Pipeline Stages</label>
            <div className="flex flex-wrap gap-2">
              {['INBOUND', 'AI_QUALIFYING', 'HIGH_INTENT', 'READY_FOR_HUMAN', 'CLOSED_WON', 'CLOSED_LOST'].map((status) => (
                <label key={status} className="flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-full border border-border-subtle hover:border-primary transition-colors">
                  <input
                    type="checkbox"
                    checked={leadFilter.statuses?.includes(status)}
                  onChange={(e) => {
                      const statuses = e.target.checked
                        ? [...(leadFilter.statuses || []), status]
                        : leadFilter.statuses?.filter((s: string) => s !== status);
                      setLeadFilter({ ...leadFilter, statuses });
                    }}
                    className="text-primary focus:ring-primary bg-surface-container border-border-subtle"
                  />
                  <span className="text-xs font-medium">{status.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Intent Score */}
          <div>
            <label className="block text-sm font-medium mb-2">Minimum Intent Score</label>
            <input
              type="number"
              min="0"
              max="100"
              value={leadFilter.minIntentScore || 0}
              onChange={(e) => setLeadFilter({ ...leadFilter, minIntentScore: parseInt(e.target.value) || 0 })}
              className="w-32 px-4 py-2 rounded-lg border border-border-subtle bg-surface-container text-text-primary focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
            />
            <p className="text-xs text-text-secondary mt-1">Only leads with intent score {'>='} this value will match</p>
          </div>
        </div>
      </GlassCard>

      {/* Steps Builder */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary">workflow</span>
            Workflow Steps ({steps.length})
          </h2>
          <Button
            variant="secondary"
            onClick={() => setShowAddStepMenu(!showAddStepMenu)}
          >
            <span className="material-symbols-outlined text-base">add</span>
            Add Step
          </Button>
        </div>

        {/* Add Step Menu */}
        {showAddStepMenu && (
          <div className="mb-6 p-4 bg-surface-container/50 rounded-lg border border-border-subtle">
            <p className="text-sm font-medium mb-3">Select a step type:</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {ACTION_TYPES.map((action) => (
                <button
                  key={action.type}
                  onClick={() => handleAddStep(action.type)}
                  className="flex flex-col items-center justify-center p-3 rounded-lg border border-border-subtle hover:border-primary hover:bg-primary/5 transition-all"
                >
                  <span className="material-symbols-outlined text-2xl mb-2 text-text-secondary">
                    {action.icon}
                  </span>
                  <span className="text-xs font-medium">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Steps List */}
        {steps.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-border-subtle rounded-lg">
            <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">
              workflow
            </span>
            <p className="text-text-secondary mb-4">No steps yet. Add your first step above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {steps.map((step, index) => (
              <div
                key={step.id}
                draggable
                onDragStart={(e) => handleDragStart(e, step, index)}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, index)}
                className="group relative bg-surface-container/50 rounded-lg p-4 border border-border-subtle hover:border-primary/50 transition-all cursor-move"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-primary font-bold text-sm shrink-0 mt-1">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="material-symbols-outlined text-sm text-text-secondary">
                        {ACTION_TYPES.find(a => a.type === step.actionType)?.icon || 'settings'}
                      </span>
                      <input
                        type="text"
                        value={step.name}
                        onChange={(e) => handleUpdateStep(step.id, { name: e.target.value })}
                        className="flex-1 bg-transparent border-none p-0 text-sm font-medium focus:ring-0 text-text-primary"
                      />
                      <span className="text-xs bg-surface-container px-2 py-0.5 rounded-full text-text-secondary">
                        {ACTION_TYPES.find(a => a.type === step.actionType)?.label || step.actionType}
                      </span>
                    </div>
                    {step.description && (
                      <p className="text-xs text-text-secondary mb-1">{step.description}</p>
                    )}
                    <p className="text-xs text-secondary-light mb-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">tune</span>
                      {stepConfigSummary(step)}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openStepConfig(step)}
                        className="text-xs text-primary hover:text-primary/80 px-2 py-1 rounded hover:bg-primary/10 transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">tune</span>
                        Configure
                      </button>
                      <button
                        onClick={() => handleDeleteStep(step.id)}
                        className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded hover:bg-red-500/10 transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-xs">delete</span>
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="w-6 h-6 rounded-full bg-text-secondary/10 flex items-center justify-center text-text-secondary cursor-grab active:cursor-grabbing">
                    <span className="material-symbols-outlined text-xs">drag_handle</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Step Configuration Modal — one editor for every action type */}
      {showConfigModal && selectedStep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4" onClick={() => setShowConfigModal(false)}>
          <div className="bg-surface-container border border-border-subtle rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="bg-surface-container border-b border-border-subtle px-6 py-4 flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-xl">
                    {ACTION_TYPES.find(a => a.type === selectedStep.actionType)?.icon || 'tune'}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">Configure Step</h3>
                  <p className="text-xs text-text-secondary">
                    {ACTION_TYPES.find(a => a.type === selectedStep.actionType)?.label || selectedStep.actionType}
                  </p>
                </div>
              </div>
              <button onClick={() => setShowConfigModal(false)} className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              {selectedStep.actionType === 'send_email' && (
                <>
                  <div>
                    <label className={labelCls}>Subject</label>
                    <input type="text" value={configDraft.subject || ''} onChange={e => setField('subject', e.target.value)} placeholder="Welcome to {{company}}, {{name}}!" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Body</label>
                    <textarea value={configDraft.body || ''} onChange={e => setField('body', e.target.value)} rows={6} placeholder={"Hi {{name}},\n\nThanks for getting in touch..."} className={`${inputCls} resize-none`} />
                    <p className={hintCls}>Variables: {'{{name}}'}, {'{{email}}'}, {'{{company}}'}, or {'{{lead.field}}'}. Line breaks are kept in the email.</p>
                  </div>
                </>
              )}

              {selectedStep.actionType === 'update_status' && (
                <div>
                  <label className={labelCls}>New Pipeline Stage</label>
                  <select value={configDraft.newStatus || ''} onChange={e => setField('newStatus', e.target.value)} className={inputCls}>
                    <option value="">Select a stage…</option>
                    {PIPELINE_STAGES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                  <p className={hintCls}>The lead moves to this stage when the step runs.</p>
                </div>
              )}

              {selectedStep.actionType === 'wait' && (
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className={labelCls}>Duration</label>
                    <input type="number" min={1} value={configDraft.duration ?? 1} onChange={e => setField('duration', Number(e.target.value))} className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label className={labelCls}>Unit</label>
                    <select value={configDraft.unit || 'hours'} onChange={e => setField('unit', e.target.value)} className={inputCls}>
                      {WAIT_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'condition' && (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Condition Role</label>
                    <select value={conditionTypeDraft} onChange={e => setConditionTypeDraft(e.target.value as any)} className={inputCls}>
                      {CONDITION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    <p className={hintCls}>{CONDITION_TYPES.find(t => t.value === conditionTypeDraft)?.hint}</p>
                  </div>
                  <div>
                    <label className={labelCls}>Field</label>
                    <input type="text" value={configDraft.field || ''} onChange={e => setField('field', e.target.value)} placeholder="status, intentScore, or variables.plan" className={inputCls} />
                    <p className={hintCls}>A lead field (e.g. status), lead.field, or variables.name.</p>
                  </div>
                  <div>
                    <label className={labelCls}>Operator</label>
                    <select value={configDraft.operator || 'equals'} onChange={e => setField('operator', e.target.value)} className={inputCls}>
                      {CONDITION_OPERATORS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Value</label>
                    <input type="text" value={configDraft.value ?? ''} onChange={e => setField('value', e.target.value)} placeholder="HIGH_INTENT or 80" className={inputCls} />
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'add_tag' && (
                <div>
                  <label className={labelCls}>Tag Name</label>
                  <input type="text" value={configDraft.tagName || ''} onChange={e => setField('tagName', e.target.value)} placeholder="e.g. Hot Lead" className={inputCls} />
                  <p className={hintCls}>Created automatically if it doesn&apos;t exist yet.</p>
                </div>
              )}

              {selectedStep.actionType === 'notify' && (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Notification Title</label>
                    <input type="text" value={configDraft.notificationTitle || ''} onChange={e => setField('notificationTitle', e.target.value)} placeholder="Workflow notification" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Message</label>
                    <textarea value={configDraft.notificationMessage || ''} onChange={e => setField('notificationMessage', e.target.value)} rows={3} placeholder="New activity for {{name}}" className={`${inputCls} resize-none`} />
                    <p className={hintCls}>Shown in your in-app notifications. Supports {'{{name}}'} and {'{{lead.field}}'}.</p>
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'web_request' && (
                <div className="space-y-3">
                  <div className="flex gap-3">
                    <div className="w-28">
                      <label className={labelCls}>Method</label>
                      <select value={configDraft.method || 'POST'} onChange={e => setField('method', e.target.value)} className={inputCls}>
                        {HTTP_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div className="flex-1">
                      <label className={labelCls}>URL</label>
                      <input type="text" value={configDraft.url || ''} onChange={e => setField('url', e.target.value)} placeholder="https://api.example.com/hook" className={inputCls} />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Headers (JSON, optional)</label>
                    <textarea value={headersText} onChange={e => setHeadersText(e.target.value)} rows={3} placeholder={'{ "Authorization": "Bearer ..." }'} className={`${inputCls} font-mono`} />
                  </div>
                  <div>
                    <label className={labelCls}>Body (JSON, optional)</label>
                    <textarea value={bodyText} onChange={e => setBodyText(e.target.value)} rows={4} placeholder={'{ "name": "{{name}}", "email": "{{email}}" }'} className={`${inputCls} font-mono`} />
                    <p className={hintCls}>Sent server-side with SSRF protection. Variables inside values are replaced before sending.</p>
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'search_twitter' && (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Search Query</label>
                    <input type="text" value={configDraft.query || ''} onChange={e => setField('query', e.target.value)} placeholder="#marketing OR #SaaS OR #startup" className={inputCls} />
                    <p className={hintCls}>Hashtags, keywords, or mentions to find leads. Requires a paid X API plan.</p>
                  </div>
                  <div>
                    <label className={labelCls}>Max Results</label>
                    <input type="number" value={configDraft.maxResults ?? 10} onChange={e => setField('maxResults', Number(e.target.value))} min={1} max={100} className={inputCls} />
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'send_twitter' && (
                <div>
                  <label className={labelCls}>Tweet Text</label>
                  <textarea value={configDraft.tweetText || ''} onChange={e => setField('tweetText', e.target.value)} placeholder="Excited to share... {{lead.name}}" rows={4} maxLength={280} className={`${inputCls} resize-none`} />
                  <p className={hintCls}>{(configDraft.tweetText || '').length}/280 · Use {'{{lead.name}}'} or {'{{lead.company}}'}.</p>
                </div>
              )}

              {selectedStep.actionType === 'send_twitter_dm' && (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Twitter Username</label>
                    <input type="text" value={configDraft.username || ''} onChange={e => setField('username', e.target.value)} placeholder="@username" className={inputCls} />
                    <p className={hintCls}>Leave blank to message the lead&apos;s own Twitter handle. Requires a paid X API plan with DM access.</p>
                  </div>
                  <div>
                    <label className={labelCls}>Message</label>
                    <textarea value={configDraft.message || ''} onChange={e => setField('message', e.target.value)} placeholder="Hi! I noticed your recent post about..." rows={4} className={`${inputCls} resize-none`} />
                  </div>
                </div>
              )}

              {selectedStep.actionType === 'follow_twitter' && (
                <div>
                  <label className={labelCls}>Twitter Username</label>
                  <input type="text" value={configDraft.username || ''} onChange={e => setField('username', e.target.value)} placeholder="@username" className={inputCls} />
                  <p className={hintCls}>Leave blank to follow the lead&apos;s own Twitter handle.</p>
                </div>
              )}

              {selectedStep.actionType === 'like_twitter' && (
                <div>
                  <label className={labelCls}>Tweet ID</label>
                  <input type="text" value={configDraft.tweetId || ''} onChange={e => setField('tweetId', e.target.value)} placeholder="1234567890123456789" className={inputCls} />
                  <p className={hintCls}>The numeric ID of the tweet to like. Supports variables like {'{{lead.lastTweetId}}'}.</p>
                </div>
              )}
            </div>

            <div className="bg-surface-container border-t border-border-subtle px-6 py-4 flex justify-end gap-3 sticky bottom-0">
              <Button variant="secondary" size="sm" onClick={() => setShowConfigModal(false)}>Cancel</Button>
              <Button size="sm" onClick={saveStepConfig}>
                <span className="material-symbols-outlined text-sm mr-1">save</span>
                Save Configuration
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
