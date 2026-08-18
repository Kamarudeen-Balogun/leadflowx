/**
 * Workflow Engine - Core automation engine for LeadFlowX
 * Handles workflow execution, triggers, and action processing
 */

import { prisma } from './prisma';
import { sendEmail } from './email-service';
import { createNotification } from './notifications';
import { safeFetch } from './safe-fetch';

// ── Types ────────────────────────────────────────────────────────────────────

export type TriggerType = 'new_lead' | 'status_change' | 'time_based' | 'manual' | 'tag_added';
export type ActionType = 'send_email' | 'update_status' | 'wait' | 'condition' | 'add_tag' | 'notify' | 'web_request' | 'send_twitter' | 'send_twitter_dm' | 'follow_twitter' | 'like_twitter' | 'search_twitter';
export type ExecutionStatus = 'running' | 'completed' | 'failed' | 'paused' | 'waiting';

export interface WorkflowContext {
  leadId: string;
  organizationId: string;
  executionId: string;
  variables: Record<string, any>;
  lead: any;
}

export interface ActionConfig {
  // For send_email
  emailAccountId?: string;
  subject?: string;
  body?: string;
  template?: string;
  
  // For update_status
  newStatus?: string;
  
  // For wait
  duration?: number;
  unit?: 'minutes' | 'hours' | 'days';
  
  // For condition
  field?: string;
  operator?: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value?: any;
  
  // For add_tag
  tagName?: string;
  
  // For notify
  notificationType?: string;
  notificationTitle?: string;
  notificationMessage?: string;
  
  // For web_request
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body_data?: any;
  
  // For retry logic
  maxRetries?: number;
  retryDelay?: number;
  retryDelayUnit?: 'seconds' | 'minutes' | 'hours';
  
  // For Twitter actions
  tweetText?: string;
  username?: string;
  tweetId?: string;
  query?: string;
  maxResults?: number;
  message?: string;
}

// ── Rate Limiting ─────────────────────────────────────────────────────────────

interface RateLimitState {
  emailsSent: number;
  windowStart: Date;
}

const rateLimitStore: Record<string, RateLimitState> = {};
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window
const DEFAULT_RATE_LIMIT = 10; // 10 emails per minute per account

function checkRateLimit(accountId: string, limit: number = DEFAULT_RATE_LIMIT): boolean {
  const now = new Date();
  const state = rateLimitStore[accountId];
  
  if (!state || (now.getTime() - state.windowStart.getTime()) > RATE_LIMIT_WINDOW_MS) {
    rateLimitStore[accountId] = {
      emailsSent: 0,
      windowStart: now,
    };
    return true;
  }
  
  if (state.emailsSent >= limit) {
    return false;
  }
  
  state.emailsSent++;
  return true;
}

function incrementRateLimitCounter(accountId: string): void {
  const state = rateLimitStore[accountId];
  if (state) {
    state.emailsSent++;
  }
}

// ── Workflow Trigger Handler ─────────────────────────────────────────────────

/**
 * Check if a lead matches the workflow's filter criteria
 */
function doesLeadMatchFilter(lead: any, filterString: string | null, filterType: string): boolean {
  if (!filterString) {
    return true; // No filter means apply to all leads
  }

  try {
    const filter = JSON.parse(filterString);
    
    // Build lead data object
    const leadData = {
      source: lead.source,
      pipelineStage: lead.pipelineStage,
      industry: lead.industry,
      companySize: lead.companySize,
      company: lead.company,
      location: lead.location,
      tags: lead.tags?.map((t: any) => t.tag.name) || [],
      intentScore: lead.intentScore,
      aiSignals: lead.aiSignals ? JSON.parse(lead.aiSignals) : [],
    };

    // Check each filter condition
    const conditions = [];
    
    // Source filter
    if (filter.sources && filter.sources.length > 0) {
      conditions.push(filter.sources.includes(leadData.source));
    }
    
    // Status filter
    if (filter.statuses && filter.statuses.length > 0) {
      conditions.push(filter.statuses.includes(leadData.pipelineStage));
    }
    
    // Industry filter
    if (filter.industries && filter.industries.length > 0) {
      conditions.push(filter.industries.includes(leadData.industry));
    }
    
    // Company size filter
    if (filter.companySizes && filter.companySizes.length > 0) {
      conditions.push(filter.companySizes.includes(leadData.companySize));
    }
    
    // Tag filter
    if (filter.tags && filter.tags.length > 0) {
      const leadHasTag = leadData.tags.some((tag: string) => filter.tags.includes(tag));
      conditions.push(leadHasTag);
    }
    
    // Intent score filter
    if (filter.minIntentScore !== undefined) {
      conditions.push(leadData.intentScore >= filter.minIntentScore);
    }
    
    // AI signals filter
    if (filter.aiSignals && filter.aiSignals.length > 0) {
      const hasSignal = filter.aiSignals.some((signal: string) => leadData.aiSignals.includes(signal));
      conditions.push(hasSignal);
    }

    // Determine if lead matches based on filter type
    if (filterType === 'all') {
      // All conditions must be true
      return conditions.length > 0 && conditions.every(c => c);
    } else {
      // Any condition can be true (default)
      return conditions.length === 0 || conditions.some(c => c);
    }
  } catch (err) {
    console.error('[WorkflowEngine] Error parsing filter:', err);
    return true; // Default to true if filter parsing fails
  }
}

/**
 * Trigger workflows when a new lead is created
 */
export async function triggerWorkflowsForNewLead(leadId: string, organizationId: string): Promise<void> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      tags: { include: { tag: true } },
    },
  });

  if (!lead) {
    return;
  }

  const workflows = await prisma.workflow.findMany({
    where: {
      organizationId,
      isActive: true,
      triggerType: 'new_lead',
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  for (const workflow of workflows as any[]) {
    // Check if trigger conditions match
    const triggerConfig = workflow.triggerConfig ? JSON.parse(workflow.triggerConfig) : {};
    
    if (triggerConfig.sourceFilter) {
      if (triggerConfig.sourceFilter.length > 0 && !triggerConfig.sourceFilter.includes(lead.source)) {
        continue; // Skip this workflow, source doesn't match
      }
    }

    // Check if lead matches workflow's filter criteria
    if (!doesLeadMatchFilter(lead, workflow.leadFilter, workflow.leadFilterType)) {
      continue; // Skip this workflow, lead doesn't match filter
    }

    await executeWorkflow(workflow.id, leadId);
  }
}

/**
 * Trigger workflows when a lead's status changes
 */
export async function triggerWorkflowsForStatusChange(
  leadId: string,
  organizationId: string,
  oldStatus: string,
  newStatus: string
): Promise<void> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      tags: { include: { tag: true } },
    },
  });

  if (!lead) {
    return;
  }

  const workflows = await prisma.workflow.findMany({
    where: {
      organizationId,
      isActive: true,
      triggerType: 'status_change',
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  for (const workflow of workflows as any[]) {
    const triggerConfig = workflow.triggerConfig ? JSON.parse(workflow.triggerConfig) : {};
    
    // Check if the status transition matches
    if (triggerConfig.fromStatus && triggerConfig.fromStatus !== oldStatus) {
      continue;
    }
    if (triggerConfig.toStatus && triggerConfig.toStatus !== newStatus) {
      continue;
    }

    // Check if lead matches workflow's filter criteria
    if (!doesLeadMatchFilter(lead, workflow.leadFilter, workflow.leadFilterType)) {
      continue;
    }

    await executeWorkflow(workflow.id, leadId);
  }
}

/**
 * Trigger workflows when a tag is added to a lead
 */
export async function triggerWorkflowsForTagAdded(
  leadId: string,
  organizationId: string,
  tagName: string
): Promise<void> {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      tags: { include: { tag: true } },
    },
  });

  if (!lead) {
    return;
  }

  const workflows = await prisma.workflow.findMany({
    where: {
      organizationId,
      isActive: true,
      triggerType: 'tag_added',
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  for (const workflow of workflows as any[]) {
    const triggerConfig = workflow.triggerConfig ? JSON.parse(workflow.triggerConfig) : {};
    
    if (triggerConfig.tagName && triggerConfig.tagName !== tagName) {
      continue;
    }

    // Check if lead matches workflow's filter criteria
    if (!doesLeadMatchFilter(lead, workflow.leadFilter, workflow.leadFilterType)) {
      continue;
    }

    await executeWorkflow(workflow.id, leadId);
  }
}

// ── Workflow Execution Engine ────────────────────────────────────────────────

/**
 * Execute a workflow for a specific lead
 */
export async function executeWorkflow(workflowId: string, leadId: string): Promise<string> {
  const workflow = await prisma.workflow.findUnique({
    where: { id: workflowId },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });
  
  if (!workflow) {
    throw new Error('Workflow not found');
  }

  if (!workflow || !workflow.isActive) {
    throw new Error('Workflow not found or inactive');
  }

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      organization: true,
      tags: { include: { tag: true } },
    },
  });

  if (!lead) {
    throw new Error('Lead not found');
  }

  // Create execution record
  const execution = await prisma.workflowExecution.create({
    data: {
      workflowId,
      leadId,
      status: 'running',
      currentStep: 0,
      context: JSON.stringify({ variables: {} }),
    },
  });

  // Create step execution records
  for (const step of workflow.steps) {
    await prisma.workflowStepExecution.create({
      data: {
        executionId: execution.id,
        stepId: step.id,
        status: 'pending',
      },
    });
  }

  // Start execution in background
  processWorkflowExecution(execution.id).catch((err) => {
    console.error(`[WorkflowEngine] Execution ${execution.id} failed:`, err);
  });

  return execution.id;
}

/**
 * Process a workflow execution
 */
export async function processWorkflowExecution(executionId: string): Promise<void> {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: {
      workflow: {
        include: {
          steps: {
            orderBy: { stepOrder: 'asc' },
          },
        },
      },
      lead: true,
      stepExecutions: {
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!execution || execution.status !== 'running') {
    return;
  }

  const context: WorkflowContext = {
    leadId: execution.leadId,
    organizationId: execution.workflow.organizationId,
    executionId: execution.id,
    variables: execution.context ? JSON.parse(execution.context).variables : {},
    lead: execution.lead,
  };

  const steps = execution.workflow.steps;
  let currentStepIndex = execution.currentStep;

  while (currentStepIndex < steps.length) {
    const step = steps[currentStepIndex];
    const stepExecution = execution.stepExecutions[currentStepIndex];

    // Check if execution is paused
    const currentExecution = await prisma.workflowExecution.findUnique({
      where: { id: executionId },
    });
    if (currentExecution?.status === 'paused') {
      return;
    }

    // Update step execution to running
    await prisma.workflowStepExecution.update({
      where: { id: stepExecution.id },
      data: { status: 'running', startedAt: new Date() },
    });

    try {
      // Execute the action with retry logic
      const result = await executeActionWithRetry(step.actionType as ActionType, step.actionConfig ? JSON.parse(step.actionConfig) : {}, context, step.id).catch((err: any) => {
        if (err?.isWait) throw err;
        throw err;
      });

      // Handle condition result
      if (step.actionType === 'condition') {
        const conditionMet = result as boolean;
        if (!conditionMet && step.conditionType === 'if') {
          // Skip to the next else_if, else, or end_if
          let skipCount = 1;
          let nextStepIndex = currentStepIndex + 1;
          while (nextStepIndex < steps.length && skipCount > 0) {
            const nextStep = steps[nextStepIndex];
            if (nextStep.actionType === 'condition') {
              if (nextStep.conditionType === 'if') {
                skipCount++;
              } else if (nextStep.conditionType === 'end_if') {
                skipCount--;
              }
            }
            nextStepIndex++;
          }
          currentStepIndex = nextStepIndex;
          continue;
        }
      }

      // Update step execution to completed
      await prisma.workflowStepExecution.update({
        where: { id: stepExecution.id },
        data: {
          status: 'completed',
          completedAt: new Date(),
          output: result ? JSON.stringify(result) : null,
        },
      });

      // Update execution progress
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          currentStep: currentStepIndex + 1,
          context: JSON.stringify({ variables: context.variables }),
        },
      });

      currentStepIndex++;
    } catch (err: any) {
      // Wait actions set the execution to 'waiting' themselves — just stop processing.
      if (err?.isWait) {
        await prisma.workflowStepExecution.update({
          where: { id: stepExecution.id },
          data: { status: 'waiting', completedAt: null },
        });
        return; // Cron will resume after resumeAt
      }

      // Update step execution to failed
      await prisma.workflowStepExecution.update({
        where: { id: stepExecution.id },
        data: {
          status: 'failed',
          completedAt: new Date(),
          error: err.message,
        },
      });

      // Update execution to failed
      await prisma.workflowExecution.update({
        where: { id: executionId },
        data: {
          status: 'failed',
          completedAt: new Date(),
          error: err.message,
        },
      });

      throw err;
    }
  }

  // Mark execution as completed
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: {
      status: 'completed',
      completedAt: new Date(),
    },
  });

  // Update workflow stats
  await prisma.workflow.update({
    where: { id: execution.workflowId },
    data: {
      executionCount: { increment: 1 },
      lastExecutedAt: new Date(),
    },
  });

  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: execution.leadId,
      type: 'workflow_completed',
      title: `Workflow "${execution.workflow.name}" completed`,
      data: JSON.stringify({ workflowId: execution.workflowId, executionId }),
    },
  });
}

/**
 * Execute an action with retry logic
 */
async function executeActionWithRetry(
  actionType: ActionType,
  config: ActionConfig,
  context: WorkflowContext,
  stepId: string
): Promise<any> {
  const maxRetries = config.maxRetries ?? 3;
  const retryDelay = config.retryDelay ?? 1;
  const retryDelayUnit = config.retryDelayUnit ?? 'seconds';
  
  let lastError: Error | undefined;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Add attempt info to context
      context.variables.__attempt__ = attempt;
      context.variables.__maxRetries__ = maxRetries;
      
      return await executeAction(actionType, config, context);
    } catch (err: any) {
      lastError = err;
      
      // Log retry attempt
      console.log(`[WorkflowEngine] Step ${stepId} attempt ${attempt}/${maxRetries} failed:`, err.message);
      
      if (attempt < maxRetries) {
        // Wait before retry
        let delayMs: number;
        switch (retryDelayUnit) {
          case 'seconds':
            delayMs = retryDelay * 1000;
            break;
          case 'minutes':
            delayMs = retryDelay * 60 * 1000;
            break;
          case 'hours':
            delayMs = retryDelay * 60 * 60 * 1000;
            break;
          default:
            delayMs = retryDelay * 1000;
        }
        
        // Cap delay at 1 minute for safety
        await new Promise((resolve) => setTimeout(resolve, Math.min(delayMs, 60000)));
      }
    }
  }
  
  throw lastError || new Error(`Action ${actionType} failed after ${maxRetries} attempts`);
}

// ── Action Handlers ──────────────────────────────────────────────────────────

async function executeAction(
  actionType: ActionType,
  config: ActionConfig,
  context: WorkflowContext
): Promise<any> {
  switch (actionType) {
    case 'send_email':
      return await actionSendEmail(config, context);
    case 'update_status':
      return await actionUpdateStatus(config, context);
    case 'wait':
      return await actionWait(config, context);
    case 'condition':
      return await actionCondition(config, context);
    case 'add_tag':
      return await actionAddTag(config, context);
    case 'notify':
      return await actionNotify(config, context);
    case 'web_request':
      return await actionWebRequest(config, context);
    case 'send_twitter':
      return await actionSendTwitter(config, context);
    case 'send_twitter_dm':
      return await actionSendTwitterDM(config, context);
    case 'follow_twitter':
      return await actionFollowTwitter(config, context);
    case 'like_twitter':
      return await actionLikeTwitter(config, context);
    case 'search_twitter':
      return await actionSearchTwitter(config, context);
    default:
      throw new Error(`Unknown action type: ${actionType}`);
  }
}

async function actionSendEmail(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const lead = context.lead;
  
  // Replace variables in subject and body
  let subject = config.subject || '';
  let body = config.body || '';
  
  subject = replaceVariables(subject, context);
  body = replaceVariables(body, context);

  // Check rate limit before sending
  if (config.emailAccountId) {
    if (!checkRateLimit(config.emailAccountId)) {
      throw new Error('Rate limit exceeded for this email account. Please try again later.');
    }
  }

  // Send email using existing email service
  const { sendEmail } = await import('./email-sender');
  const result = await sendEmail({
    to: lead.email,
    subject,
    html: body.replace(/\n/g, '<br>'), // Convert newlines to <br>
    accountId: config.emailAccountId,
    leadId: context.leadId,
  });

  if (!result.success) {
    throw new Error(result.error || 'Failed to send email');
  }

  // Increment rate limit counter
  if (config.emailAccountId) {
    incrementRateLimitCounter(config.emailAccountId);
  }

  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'email_sent',
      title: `Email sent: ${subject}`,
      data: JSON.stringify({ subject, to: lead.email }),
    },
  });

  return result;
}

async function actionUpdateStatus(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const newStatus = config.newStatus;
  if (!newStatus) {
    throw new Error('No status specified');
  }

  // Update lead pipeline stage
  const lead = await prisma.lead.update({
    where: { id: context.leadId },
    data: { pipelineStage: newStatus as any },
  });

  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'status_changed',
      title: `Status changed to ${newStatus}`,
      data: JSON.stringify({ newStatus }),
    },
  });

  // Create event
  await prisma.event.create({
    data: {
      leadId: context.leadId,
      type: 'STATUS_CHANGED',
      title: `Status changed to ${newStatus}`,
      data: JSON.stringify({ newStatus }),
    },
  });

  return { success: true, newStatus };
}

async function actionWait(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const duration = config.duration || 1;
  const unit = config.unit || 'hours';

  let waitMs: number;
  switch (unit) {
    case 'minutes': waitMs = duration * 60 * 1000; break;
    case 'hours':   waitMs = duration * 60 * 60 * 1000; break;
    case 'days':    waitMs = duration * 24 * 60 * 60 * 1000; break;
    default:        waitMs = duration * 60 * 60 * 1000;
  }

  const resumeAt = new Date(Date.now() + waitMs);
  await prisma.workflowExecution.update({
    where: { id: context.executionId },
    data: { status: 'waiting', pausedAt: new Date(), resumeAt },
  });

  // Signal the caller to stop processing — cron will resume after resumeAt.
  throw Object.assign(new Error('__WAIT__'), { isWait: true, resumeAt });
}

async function actionCondition(config: ActionConfig, context: WorkflowContext): Promise<boolean> {
  const field = config.field;
  const operator = config.operator || 'equals';
  const value = config.value;

  if (!field) {
    return false;
  }

  // Get field value from context
  let fieldValue: any;
  if (field.startsWith('lead.')) {
    const fieldName = field.replace('lead.', '');
    fieldValue = context.lead[fieldName];
  } else if (field.startsWith('variables.')) {
    const varName = field.replace('variables.', '');
    fieldValue = context.variables[varName];
  } else {
    fieldValue = context.lead[field];
  }

  // Compare values
  switch (operator) {
    case 'equals':
      return fieldValue === value;
    case 'not_equals':
      return fieldValue !== value;
    case 'contains':
      return String(fieldValue).includes(String(value));
    case 'greater_than':
      return Number(fieldValue) > Number(value);
    case 'less_than':
      return Number(fieldValue) < Number(value);
    default:
      return false;
  }
}

async function actionAddTag(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const tagName = config.tagName;
  if (!tagName) {
    throw new Error('No tag name specified');
  }

  // Find or create tag
  let tag = await prisma.leadTag.findFirst({
    where: { name: tagName, organizationId: context.organizationId },
  });

  if (!tag) {
    tag = await prisma.leadTag.create({
      data: {
        name: tagName,
        organizationId: context.organizationId,
      },
    });
  }

  // Add tag to lead
  await prisma.leadTagRelation.upsert({
    where: {
      leadId_tagId: {
        leadId: context.leadId,
        tagId: tag.id,
      },
    },
    create: {
      leadId: context.leadId,
      tagId: tag.id,
    },
    update: {},
  });

  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'tag_added',
      title: `Tag added: ${tagName}`,
      data: JSON.stringify({ tagName }),
    },
  });

  return { success: true, tagName };
}

async function actionNotify(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const title = replaceVariables(config.notificationTitle || 'Workflow notification', context);
  const message = replaceVariables(config.notificationMessage || '', context);

  await createNotification({
    type: config.notificationType || 'workflow',
    title,
    message,
    leadId: context.leadId,
    organizationId: context.organizationId,
    data: { executionId: context.executionId },
  });

  return { success: true };
}

// Block SSRF: a workflow's web_request URL is user-configured, so it must not be
// allowed to reach internal/cloud-metadata endpoints. The hardened guard lives
// in ./safe-fetch (shared with the webhook/Slack integrations).
async function actionWebRequest(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const rawUrl = replaceVariables(config.url || '', context);
  const method = config.method || 'POST';
  const headers = config.headers || {};
  const body = config.body_data ? JSON.parse(replaceVariables(JSON.stringify(config.body_data), context)) : undefined;

  if (!rawUrl) {
    throw new Error('No URL specified');
  }

  // SSRF guard + scheme validation + bounded request (10s, no redirects).
  const response = await safeFetch(rawUrl, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`Web request failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json().catch(() => ({}));
  return { success: true, response: result };
}

// ── Logging Functions ─────────────────────────────────────────────────────────

/**
 * Log a message to a workflow execution
 */
export async function logWorkflowExecution(
  executionId: string,
  message: string,
  level: 'info' | 'success' | 'warning' | 'error' | 'debug' = 'info',
  stepId?: string,
  data?: Record<string, any>
): Promise<void> {
  try {
    await prisma.workflowExecutionLog.create({
      data: {
        executionId,
        stepId,
        level,
        message,
        data: data ? JSON.stringify(data) : null,
      },
    });
  } catch (err) {
    console.error(`[WorkflowEngine] Failed to log:`, err);
  }
}

// ── Helper Functions ──────────────────────────────────────────────────────────

function replaceVariables(template: string, context: WorkflowContext): string {
  return template
    .replace(/\{\{lead\.(\w+)\}\}/g, (_, field) => context.lead[field] || '')
    .replace(/\{\{variables\.(\w+)\}\}/g, (_, name) => context.variables[name] || '')
    .replace(/\{\{(\w+)\}\}/g, (_, name) => {
      if (context.lead[name] !== undefined) return context.lead[name];
      if (context.variables[name] !== undefined) return context.variables[name];
      return '';
    });
}

// ── Workflow Management ──────────────────────────────────────────────────────

export async function pauseWorkflowExecution(executionId: string): Promise<void> {
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: { status: 'paused', pausedAt: new Date() },
  });
}

export async function resumeWorkflowExecution(executionId: string): Promise<void> {
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: { status: 'running', resumedAt: new Date() },
  });

  // Continue processing
  processWorkflowExecution(executionId).catch((err) => {
    console.error(`[WorkflowEngine] Execution ${executionId} failed on resume:`, err);
  });
}

export async function stopWorkflowExecution(executionId: string): Promise<void> {
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: { status: 'failed', completedAt: new Date(), error: 'Stopped by user' },
  });
}

// ── Workflow Templates ───────────────────────────────────────────────────────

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
  conditionType?: 'if' | 'else_if' | 'else' | 'end_if';
  conditionConfig?: any;
}

export const WORKFLOW_TEMPLATES: Record<string, WorkflowTemplate> = {
  // ── GYM & FITNESS ────────────────────────────────────────────────────────────
  gym_membership_onboarding: {
    key: 'gym_membership_onboarding',
    name: 'Gym Membership Onboarding',
    description: 'Welcome new gym members with a structured onboarding sequence including class schedules, trainer introductions, and membership benefits.',
    category: 'gym_fitness',
    icon: 'fitness_center',
    color: '#10B981',
    useCases: ['New member welcome', 'Class schedule delivery', 'Trainer introduction', 'Facility tour booking'],
    defaultTriggerType: 'new_lead',
    defaultLeadFilter: { sources: ['WEB_FORM', 'WEBHOOK'] },
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Welcome Email', 
        description: 'Send welcome email with membership details',
        actionConfig: { 
          subject: 'Welcome to {{company}}! Your Fitness Journey Starts Here 💪', 
          body: `Hi {{name}},

Welcome to {{company}}! We're thrilled to have you as part of our fitness family.

📋 YOUR MEMBERSHIP DETAILS:
• Membership Type: Premium
• Start Date: Today
• Access: Full gym, classes & amenities

🎯 GETTING STARTED:
1. Download our mobile app for class bookings
2. Schedule your complimentary fitness assessment
3. Check out our group class schedule

📍 LOCATION HOURS:
• Mon-Fri: 5:00 AM - 11:00 PM
• Sat-Sun: 6:00 AM - 9:00 PM

Questions? Reply to this email or call us at any time.

Let's achieve your fitness goals together!

Best regards,
The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: New Member', 
        actionConfig: { tagName: 'New Member' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 2 days', 
        actionConfig: { duration: 2, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Class Schedule & Trainer Intro', 
        description: 'Send class schedule and introduce personal trainers',
        actionConfig: { 
          subject: 'Your Personalized Class Schedule & Meet Our Trainers', 
          body: `Hi {{name}},

Ready to crush your fitness goals? Here's everything you need to know about our classes and trainers!

📅 THIS WEEK'S TOP CLASSES:
• Monday 6:00 AM - High-Intensity Interval Training (HIIT)
• Tuesday 5:30 PM - Yoga Flow
• Wednesday 6:00 AM - Spin Class
• Thursday 7:00 PM - Strength Training
• Saturday 9:00 AM - Zumba

💪 MEET OUR TRAINERS:
• Sarah Johnson - HIIT & Strength Specialist (5+ years exp)
• Mike Chen - Yoga & Mobility Expert (Certified RYT-500)
• Lisa Park - Spin & Cardio Coach (Former Pro Cyclist)

🎁 BONUS: Book your FREE 30-minute personal training session this week!

[Book Your Session]

See you in class!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 5 days', 
        actionConfig: { duration: 5, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'First Week Check-in', 
        description: 'Check in on their first week experience',
        actionConfig: { 
          subject: 'How Was Your First Week? We Want to Hear From You!', 
          body: `Hi {{name}},

You've completed your first week at {{company}}! 🎉

We'd love to hear about your experience:

✅ Did you try any classes?
✅ Meet any of our trainers?
✅ Have any questions about equipment?

📝 QUICK FEEDBACK SURVEY:
Help us improve by taking our 2-minute survey:
[Take Survey]

💡 PRO TIP: Members who attend 3+ classes in their first week are 80% more likely to hit their fitness goals!

Questions? Just reply to this email.

Keep crushing it!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 6, 
        actionType: 'wait', 
        name: 'Wait 7 days', 
        actionConfig: { duration: 7, unit: 'days' } 
      },
      { 
        stepOrder: 7, 
        actionType: 'send_email', 
        name: 'Membership Upgrade Offer', 
        description: 'Offer premium membership upgrade with special discount',
        actionConfig: { 
          subject: 'Exclusive Offer: Upgrade to Premium Plus & Save 20%', 
          body: `Hi {{name}},

As a valued new member, you're eligible for an exclusive upgrade offer!

⭐ PREMIUM PLUS BENEFITS:
• Unlimited personal training sessions (2/month included)
• Priority class booking (24 hours early access)
• Free guest passes (4 per month)
• Towel service & locker included
• 10% discount on merchandise & supplements

💰 SPECIAL OFFER:
Upgrade within the next 7 days and save 20% on your first 3 months!

Regular: $149/month
Your Price: $119/month

[Upgrade Now]

This offer expires in 7 days. Don't miss out!

Best regards,
The {{company}} Team` 
        } 
      },
    ],
  },
  
  gym_membership_renewal: {
    key: 'gym_membership_renewal',
    name: 'Gym Membership Renewal Reminder',
    description: 'Automated reminders for membership renewals with special offers and loyalty rewards.',
    category: 'gym_fitness',
    icon: 'autorenew',
    color: '#10B981',
    useCases: ['Membership renewal', 'Loyalty rewards', 'Retention campaigns'],
    defaultTriggerType: 'time_based',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: '30-Day Renewal Reminder', 
        description: 'Send renewal reminder 30 days before expiry',
        actionConfig: { 
          subject: 'Your Membership Renews Soon - Exclusive Loyalty Offer Inside!', 
          body: `Hi {{name}},

Your {{company}} membership will renew in 30 days!

📊 YOUR MEMBERSHIP STATS:
• Months Active: {{variables.monthsActive}}
• Classes Attended: {{variables.classesAttended}}
• Personal Training Sessions: {{variables.ptSessions}}

🎁 LOYALTY REWARD:
As a thank you for being a loyal member, enjoy:
• 15% off your renewal if you renew today
• Free personal training session
• Exclusive member merchandise

[Renew Now & Save]

Questions about your membership? Reply to this email.

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'wait', 
        name: 'Wait 14 days', 
        actionConfig: { duration: 14, unit: 'days' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'send_email', 
        name: '14-Day Final Reminder', 
        description: 'Send final reminder 14 days before expiry',
        actionConfig: { 
          subject: '⏰ 2 Weeks Left: Don\'t Lose Your Membership Benefits', 
          body: `Hi {{name}},

Just a friendly reminder - your membership renews in 2 weeks!

⚠️ DON'T LOSE:
• Your class booking priority
• Personal training credits
• Guest passes
• Member-exclusive rates

💎 UPGRADE OPTION:
Switch to Premium Plus and get:
• 2 free personal training sessions/month
• Priority booking
• Free guest passes

[Manage Membership]

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 3, 
        actionType: 'wait', 
        name: 'Wait 7 days', 
        actionConfig: { duration: 7, unit: 'days' } 
      },
      { 
        stepOrder: 4, 
        actionType: 'send_email', 
        name: '7-Day Urgent Reminder', 
        description: 'Send urgent reminder 7 days before expiry',
        actionConfig: { 
          subject: '🚨 Last Chance: Your Membership Expires in 7 Days!', 
          body: `Hi {{name}},

Your membership expires in just 7 days!

Act now to continue your fitness journey without interruption.

[Renew Now]

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── RESTAURANT ──────────────────────────────────────────────────────────────
  restaurant_reservation_followup: {
    key: 'restaurant_reservation_followup',
    name: 'Restaurant Reservation Follow-up',
    description: 'Automated follow-up for restaurant reservations including confirmation, reminders, and post-dining feedback requests.',
    category: 'restaurant',
    icon: 'restaurant',
    color: '#F59E0B',
    useCases: ['Reservation confirmation', 'Dining reminders', 'Feedback collection', 'Special occasions'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Reservation Confirmation', 
        description: 'Send reservation confirmation email',
        actionConfig: { 
          subject: 'Reservation Confirmed at {{company}} 🍽️', 
          body: `Hi {{name}},

Your reservation is confirmed!

📅 RESERVATION DETAILS:
• Date: {{variables.reservationDate}}
• Time: {{variables.reservationTime}}
• Party Size: {{variables.partySize}} guests
• Confirmation #: {{variables.confirmationNumber}}

📍 LOCATION:
{{variables.restaurantAddress}}

🍽️ DIETARY REQUIREMENTS:
Let us know if you have any dietary restrictions or special requests.

[Modify Reservation]

We look forward to serving you!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Reservation', 
        actionConfig: { tagName: 'Reservation' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 1 day before', 
        actionConfig: { duration: 24, unit: 'hours' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Day-Before Reminder', 
        description: 'Send reminder the day before reservation',
        actionConfig: { 
          subject: 'Tomorrow: Your Reservation at {{company}}', 
          body: `Hi {{name}},

This is a friendly reminder about your reservation tomorrow!

📅 TOMORROW:
• Time: {{variables.reservationTime}}
• Party: {{variables.partySize}} guests

🚗 GETTING HERE:
[View Directions]

Running late? Call us at {{variables.restaurantPhone}}

See you tomorrow!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 1 day after', 
        actionConfig: { duration: 24, unit: 'hours' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Feedback Request', 
        description: 'Request feedback after dining',
        actionConfig: { 
          subject: 'How Was Your Experience? We\'d Love Your Feedback!', 
          body: `Hi {{name}},

Thank you for dining with us at {{company}}! 🙏

We hope you had a wonderful experience. Your feedback helps us serve you better.

⭐ RATE YOUR EXPERIENCE:
[Leave a Review] - Takes only 2 minutes!

📸 SHARE YOUR MOMENTS:
Tag us on Instagram @{{variables.instagramHandle}} for a chance to be featured!

🎁 BONUS:
Leave a review and get 10% off your next visit!

We hope to see you again soon!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 6, 
        actionType: 'wait', 
        name: 'Wait 14 days', 
        actionConfig: { duration: 14, unit: 'days' } 
      },
      { 
        stepOrder: 7, 
        actionType: 'send_email', 
        name: 'Come Back Offer', 
        description: 'Send special offer to encourage return visit',
        actionConfig: { 
          subject: 'We Miss You! Enjoy 15% Off Your Next Visit 🍷', 
          body: `Hi {{name}},

It's been a while since we last saw you at {{company}}!

We miss you and have a special offer:

🍷 15% OFF YOUR NEXT VISIT
Use code: WELCOMEBACK15

Valid for the next 30 days. Dine-in only.

📅 MAKE A RESERVATION:
[Book Now]

Special occasions? We offer private dining rooms for groups of 10+.

Can't wait to serve you again!

The {{company}} Team` 
        } 
      },
    ],
  },

  restaurant_special_events: {
    key: 'restaurant_special_events',
    name: 'Restaurant Special Events & Promotions',
    description: 'Promote special events, holiday menus, and seasonal promotions to your restaurant customers.',
    category: 'restaurant',
    icon: 'celebration',
    color: '#F59E0B',
    useCases: ['Holiday promotions', 'Special events', 'Seasonal menus', 'Private dining'],
    defaultTriggerType: 'manual',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Event Announcement', 
        description: 'Announce special event or promotion',
        actionConfig: { 
          subject: '🎉 Special Event at {{company}}: {{variables.eventName}}', 
          body: `Hi {{name}},

You're invited to a special event at {{company}}!

🎊 {{variables.eventName}}
📅 Date: {{variables.eventDate}}
⏰ Time: {{variables.eventTime}}
💰 Price: {{variables.eventPrice}}

🍽️ WHAT TO EXPECT:
{{variables.eventDescription}}

🎟️ LIMITED SEATS AVAILABLE:
[Reserve Your Spot]

Don't miss out - reservations are filling fast!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Event Interest', 
        actionConfig: { tagName: 'Event Interest' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 7 days', 
        actionConfig: { duration: 7, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Event Reminder', 
        description: 'Remind about upcoming event',
        actionConfig: { 
          subject: '⏰ Don\'t Miss: {{variables.eventName}} is Coming Up!', 
          body: `Hi {{name}},

Just a reminder - {{variables.eventName}} is just around the corner!

📅 {{variables.eventDate}} at {{variables.eventTime}}

Still haven't reserved? Limited seats remain!

[Reserve Now]

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── REAL ESTATE ─────────────────────────────────────────────────────────────
  real_estate_buyer: {
    key: 'real_estate_buyer',
    name: 'Real Estate Buyer Journey',
    description: 'Comprehensive buyer journey from inquiry to closing with property recommendations and viewing schedules.',
    category: 'real_estate',
    icon: 'home',
    color: '#3B82F6',
    useCases: ['Property inquiries', 'Buyer nurturing', 'Viewing schedules', 'Closing support'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Welcome & Property Match', 
        description: 'Send welcome email with matching properties',
        actionConfig: { 
          subject: 'Your Property Search Starts Here! 🏠', 
          body: `Hi {{name}},

Thank you for your interest in finding your dream home!

🎯 YOUR SEARCH CRITERIA:
• Location: {{variables.preferredLocation}}
• Budget: {{variables.budget}}
• Type: {{variables.propertyType}}
• Bedrooms: {{variables.bedrooms}}

🏡 TOP MATCHING PROPERTIES:
We've found 5 properties that match your criteria!

[View Properties]

📅 NEXT STEPS:
Let's schedule a call to discuss your requirements in detail.

[Book a Call]

Looking forward to helping you find your perfect home!

Best regards,
{{variables.agentName}}
{{company}}` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Buyer Lead', 
        actionConfig: { tagName: 'Buyer Lead' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 4 hours', 
        actionConfig: { duration: 4, unit: 'hours' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Schedule Viewing', 
        description: 'Prompt to schedule property viewing',
        actionConfig: { 
          subject: 'Ready to See Your Dream Home? Schedule a Viewing!', 
          body: `Hi {{name}},

Have you had a chance to review the properties I sent?

🏠 POPULAR PROPERTIES THIS WEEK:
• 123 Main St - Open House Saturday 2-4 PM
• 456 Oak Ave - Virtual Tour Available
• 789 Pine Rd - Price Reduced!

📅 SCHEDULE A VIEWING:
I have availability this week:
• Tuesday: 10 AM - 2 PM
• Thursday: 3 PM - 6 PM
• Saturday: 9 AM - 12 PM

[Book a Viewing]

Questions? Just reply to this email or call me at {{variables.agentPhone}}.

Best regards,
{{variables.agentName}}` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 3 days', 
        actionConfig: { duration: 3, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Market Update', 
        description: 'Send market update and new listings',
        actionConfig: { 
          subject: '📊 Market Update: New Listings in {{variables.preferredLocation}}', 
          body: `Hi {{name}},

Here's your weekly market update for {{variables.preferredLocation}}!

📈 MARKET SNAPSHOT:
• Average Price: {{variables.avgPrice}}
• Days on Market: {{variables.avgDays}}
• New Listings: {{variables.newListings}}

🆕 NEW LISTINGS THIS WEEK:
[View All New Listings]

💡 BUYER TIP:
Interest rates are expected to change next month. Now might be a great time to lock in your rate!

Ready to make a move? Let's chat!

Best regards,
{{variables.agentName}}` 
        } 
      },
      { 
        stepOrder: 6, 
        actionType: 'wait', 
        name: 'Wait 7 days', 
        actionConfig: { duration: 7, unit: 'days' } 
      },
      { 
        stepOrder: 7, 
        actionType: 'notify', 
        name: 'Agent Follow-up Reminder', 
        description: 'Notify agent to follow up personally',
        actionConfig: { 
          notificationType: 'reminder', 
          notificationTitle: 'Follow up with {{name}}', 
          notificationMessage: 'Buyer lead hasn\'t scheduled a viewing yet. Consider a personal call.' 
        } 
      },
    ],
  },

  real_estate_seller: {
    key: 'real_estate_seller',
    name: 'Real Estate Seller Journey',
    description: 'Guide home sellers through the listing process with market analysis and selling tips.',
    category: 'real_estate',
    icon: 'sell',
    color: '#3B82F6',
    useCases: ['Home valuation', 'Listing preparation', 'Marketing plan', 'Open house'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Home Valuation Request', 
        description: 'Send home valuation information',
        actionConfig: { 
          subject: 'Your Home Valuation Request - Let\'s Get Started!', 
          body: `Hi {{name}},

Thank you for trusting {{company}} with your home sale!

🏠 YOUR PROPERTY:
{{variables.propertyAddress}}

📊 COMPLIMENTARY MARKET ANALYSIS:
I'll prepare a comprehensive market analysis showing:
• Current market value estimate
• Comparable recent sales
• Recommended listing price
• Expected time on market

📅 SCHEDULE YOUR CONSULTATION:
[Book a Call]

Looking forward to helping you get the best price for your home!

Best regards,
{{variables.agentName}}` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Seller Lead', 
        actionConfig: { tagName: 'Seller Lead' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 2 days', 
        actionConfig: { duration: 2, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Selling Tips', 
        description: 'Send home selling tips and preparation guide',
        actionConfig: { 
          subject: '5 Tips to Sell Your Home Faster & For More Money', 
          body: `Hi {{name}},

Preparing your home for sale? Here are my top 5 tips:

🏠 1. BOOST CURB APPEAL
First impressions matter! Simple landscaping and a fresh front door color can add $10K+ to offers.

🧹 2. DEEP CLEAN & DECLUTTER
Buyers love spacious, clean homes. Consider renting a storage unit for excess items.

💡 3. LET THE LIGHT IN
Open curtains, clean windows, and add brighter bulbs. Bright homes sell faster!

🎨 4. NEUTRAL COLORS
Consider repainting bold walls with neutral tones. It helps buyers envision themselves living there.

📸 5. PROFESSIONAL PHOTOS
We include professional photography in all our listings - homes with pro photos sell 32% faster!

📅 READY TO LIST?
[Schedule a Listing Consultation]

Best regards,
{{variables.agentName}}` 
        } 
      },
    ],
  },

  // ── E-COMMERCE ───────────────────────────────────────────────────────────────
  ecommerce_cart_abandonment: {
    key: 'ecommerce_cart_abandonment',
    name: 'E-commerce Cart Abandonment Recovery',
    description: 'Recover abandoned carts with a series of personalized reminders and incentive offers.',
    category: 'ecommerce',
    icon: 'shopping_cart',
    color: '#8B5CF6',
    useCases: ['Cart recovery', 'Abandoned checkout', 'Conversion optimization'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'wait', 
        name: 'Wait 1 hour', 
        actionConfig: { duration: 1, unit: 'hours' } 
      },
      { 
        stepOrder: 1, 
        actionType: 'send_email', 
        name: 'Cart Reminder', 
        description: 'Send first cart reminder',
        actionConfig: { 
          subject: 'You Left Something Behind! 🛒', 
          body: `Hi {{name}},

Your shopping cart is waiting for you!

🛒 YOUR CART:
{{variables.cartItems}}

💰 CART TOTAL: {{variables.cartTotal}}

[Complete Your Purchase]

Items in your cart are selling fast. Don't miss out!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 24 hours', 
        actionConfig: { duration: 24, unit: 'hours' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Discount Offer', 
        description: 'Send discount code to encourage purchase',
        actionConfig: { 
          subject: '🎁 Special 10% Off Just For You!', 
          body: `Hi {{name}},

Still thinking about your cart?

Here's a special discount to help you decide:

🎟️ USE CODE: COMEBACK10
10% OFF your entire order!

🛒 YOUR CART IS SAVED:
{{variables.cartItems}}

[Apply Discount & Checkout]

Offer expires in 48 hours.

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 48 hours', 
        actionConfig: { duration: 48, unit: 'hours' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Final Reminder', 
        description: 'Send final reminder before cart expires',
        actionConfig: { 
          subject: '⏰ Last Chance: Your Cart Items Are Almost Gone!', 
          body: `Hi {{name}},

This is your last chance!

Your cart items are in high demand and may sell out:

🛒 YOUR CART:
{{variables.cartItems}}

⚠️ STOCK IS LOW:
Several items in your cart have limited availability.

[Complete Your Order Now]

Don't miss out on these products!

The {{company}} Team` 
        } 
      },
    ],
  },

  ecommerce_post_purchase: {
    key: 'ecommerce_post_purchase',
    name: 'E-commerce Post-Purchase Journey',
    description: 'Nurture customers after purchase with order updates, review requests, and loyalty offers.',
    category: 'ecommerce',
    icon: 'local_shipping',
    color: '#8B5CF6',
    useCases: ['Order confirmation', 'Shipping updates', 'Review requests', 'Loyalty programs'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Order Confirmation', 
        description: 'Send order confirmation email',
        actionConfig: { 
          subject: 'Order Confirmed! 🎉 Order #{{variables.orderNumber}}', 
          body: `Hi {{name}},

Thank you for your order!

📦 ORDER DETAILS:
Order #: {{variables.orderNumber}}
Total: {{variables.orderTotal}}

🛍️ ITEMS:
{{variables.orderItems}}

📍 SHIPPING TO:
{{variables.shippingAddress}}

🚚 ESTIMATED DELIVERY:
{{variables.estimatedDelivery}}

[Track Your Order]

Questions? Reply to this email or contact support.

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Customer', 
        actionConfig: { tagName: 'Customer' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 7 days', 
        actionConfig: { duration: 7, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Review Request', 
        description: 'Request product review',
        actionConfig: { 
          subject: 'How Are You Enjoying Your Purchase? ⭐', 
          body: `Hi {{name}},

We'd love to hear your thoughts!

📝 REVIEW YOUR PURCHASE:
{{variables.orderItems}}

[Write a Review]

🎁 BONUS:
Leave a review and get 15% off your next order!

Your feedback helps other customers make better decisions.

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 14 days', 
        actionConfig: { duration: 14, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Loyalty Offer', 
        description: 'Send loyalty discount for repeat purchase',
        actionConfig: { 
          subject: '🎁 Thank You! Here\'s 20% Off Your Next Order', 
          body: `Hi {{name}},

As a valued customer, we have a special offer for you!

🎟️ 20% OFF YOUR NEXT ORDER
Use code: LOYAL20

🆕 NEW ARRIVALS:
Check out our latest products!

[Shop Now]

Thank you for being a loyal customer!

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── CONSULTING & PROFESSIONAL SERVICES ───────────────────────────────────────
  consulting_inquiry: {
    key: 'consulting_inquiry',
    name: 'Consulting Inquiry Follow-up',
    description: 'Nurture consulting leads from inquiry to discovery call to proposal.',
    category: 'consulting',
    icon: 'business_center',
    color: '#EC4899',
    useCases: ['Service inquiries', 'Discovery calls', 'Proposal follow-up', 'Client onboarding'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Welcome & Discovery Call', 
        description: 'Send welcome email with discovery call booking',
        actionConfig: { 
          subject: 'Thanks for Your Interest! Let\'s Schedule Your Discovery Call', 
          body: `Hi {{name}},

Thank you for your interest in {{company}}!

🎯 HOW WE CAN HELP:
Based on your inquiry, here's how our consulting services can support your goals:

• Strategic Planning & Execution
• Process Optimization
• Team Development
• Growth Strategy

📅 BOOK YOUR FREE DISCOVERY CALL:
A 30-minute call to discuss your challenges and goals.

[Schedule Your Call]

Looking forward to connecting!

Best regards,
{{variables.consultantName}}
{{company}}` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Consulting Lead', 
        actionConfig: { tagName: 'Consulting Lead' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 2 days', 
        actionConfig: { duration: 2, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Case Studies', 
        description: 'Send case studies and success stories',
        actionConfig: { 
          subject: 'Case Studies: How We\'ve Helped Businesses Like Yours', 
          body: `Hi {{name}},

Want to see real results from our consulting work?

📊 CASE STUDY HIGHLIGHTS:

🏢 E-COMMERCE COMPANY
• Challenge: Low conversion rates
• Solution: Process optimization & UX redesign
• Result: 45% increase in conversions

🏥 HEALTHCARE STARTUP
• Challenge: Scaling operations
• Solution: Strategic planning & team development
• Result: 3x revenue growth in 12 months

📈 FINTECH COMPANY
• Challenge: Market expansion
• Solution: Growth strategy & partnerships
• Result: Successfully entered 5 new markets

[View Full Case Studies]

Ready to discuss how we can help your business?

Best regards,
{{variables.consultantName}}
{{company}}` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 5 days', 
        actionConfig: { duration: 5, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Follow-up', 
        description: 'Personal follow-up to schedule call',
        actionConfig: { 
          subject: 'Any Questions? Let\'s Chat!', 
          body: `Hi {{name}},

I wanted to follow up and see if you have any questions about our consulting services.

🤔 COMMON QUESTIONS:
• How long does a typical engagement last?
• What's the investment?
• How do we measure success?

I'd be happy to answer these or any other questions you might have.

📅 LET'S CONNECT:
[Schedule a Quick Chat]

Looking forward to hearing from you!

Best regards,
{{variables.consultantName}}
{{company}}` 
        } 
      },
    ],
  },

  // ── SAAS & TECHNOLOGY ────────────────────────────────────────────────────────
  saas_trial_onboarding: {
    key: 'saas_trial_onboarding',
    name: 'SaaS Trial Onboarding',
    description: 'Convert trial users to paying customers with onboarding emails and feature highlights.',
    category: 'saas',
    icon: 'cloud',
    color: '#06B6D4',
    useCases: ['Trial conversion', 'Feature adoption', 'User onboarding', 'Upgrade prompts'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Welcome to Trial', 
        description: 'Send trial welcome email',
        actionConfig: { 
          subject: 'Welcome to {{company}}! Your 14-Day Trial Starts Now 🚀', 
          body: `Hi {{name}},

Welcome to your free 14-day trial of {{company}}!

🎯 GETTING STARTED:
1. Complete your profile setup
2. Connect your first integration
3. Invite your team members

📚 QUICK START GUIDE:
[View Guide] - 5-minute setup tutorial

💡 PRO TIP:
Users who complete setup within 24 hours are 3x more likely to see results!

Questions? Reply to this email or use our live chat.

Happy exploring!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Trial User', 
        actionConfig: { tagName: 'Trial User' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 2 days', 
        actionConfig: { duration: 2, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Feature Highlight', 
        description: 'Highlight key features',
        actionConfig: { 
          subject: 'Discover {{company}}\'s Most Powerful Features', 
          body: `Hi {{name}},

Did you know {{company}} can do all this?

✨ FEATURE SPOTLIGHT:

📊 Advanced Analytics
Track every metric that matters to your business.

🔄 Automation Workflows
Save hours with automated processes.

👥 Team Collaboration
Work together seamlessly with your team.

🔗 Integrations
Connect with 50+ tools you already use.

[Explore Features]

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 5 days', 
        actionConfig: { duration: 5, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Trial Halfway', 
        description: 'Remind about trial progress',
        actionConfig: { 
          subject: '⏰ Your Trial is Halfway Over - Don\'t Miss Out!', 
          body: `Hi {{name}},

You're halfway through your trial!

📈 YOUR PROGRESS:
• Days remaining: 7
• Features explored: {{variables.featuresExplored}}
• Actions taken: {{variables.actionsTaken}}

🚀 UNLOCK MORE:
Upgrade now and get:
• Unlimited access to all features
• Priority support
• Custom integrations

[See Plans]

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 6, 
        actionType: 'wait', 
        name: 'Wait 5 days', 
        actionConfig: { duration: 5, unit: 'days' } 
      },
      { 
        stepOrder: 7, 
        actionType: 'send_email', 
        name: 'Trial Ending Soon', 
        description: 'Urgent trial ending reminder',
        actionConfig: { 
          subject: '🚨 Only 2 Days Left: Your Trial Ends Soon!', 
          body: `Hi {{name}},

Your trial ends in just 2 days!

Don't lose your progress:
• Your data and settings
• Custom configurations
• Team invitations

🎁 SPECIAL OFFER:
Upgrade today and get 20% off your first 3 months!

[Upgrade Now]

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── HEALTHCARE & WELLNESS ────────────────────────────────────────────────────
  healthcare_appointment_reminder: {
    key: 'healthcare_appointment_reminder',
    name: 'Healthcare Appointment Reminder',
    description: 'Automated appointment reminders and follow-ups for healthcare providers.',
    category: 'healthcare',
    icon: 'medical_services',
    color: '#EF4444',
    useCases: ['Appointment reminders', 'Follow-up care', 'Health tips', 'Check-up scheduling'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Appointment Confirmation', 
        description: 'Send appointment confirmation',
        actionConfig: { 
          subject: 'Appointment Confirmed at {{company}}', 
          body: `Hi {{name}},

Your appointment is confirmed!

📅 APPOINTMENT DETAILS:
• Date: {{variables.appointmentDate}}
• Time: {{variables.appointmentTime}}
• Provider: {{variables.providerName}}
• Location: {{variables.location}}

📋 WHAT TO BRING:
• Insurance card
• ID
• List of current medications

[Add to Calendar]

Need to reschedule? Call us at {{variables.phone}}.

See you soon!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Patient', 
        actionConfig: { tagName: 'Patient' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 1 day before', 
        actionConfig: { duration: 24, unit: 'hours' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Day Before Reminder', 
        description: 'Send reminder the day before',
        actionConfig: { 
          subject: 'Reminder: Your Appointment Tomorrow', 
          body: `Hi {{name}},

This is a friendly reminder about your appointment tomorrow!

📅 TOMORROW:
• Time: {{variables.appointmentTime}}
• Provider: {{variables.providerName}}
• Location: {{variables.location}}

🚗 DIRECTIONS:
[Get Directions]

Running late? Call us at {{variables.phone}}.

See you tomorrow!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 1 day after', 
        actionConfig: { duration: 24, unit: 'hours' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Post-Visit Follow-up', 
        description: 'Send follow-up after appointment',
        actionConfig: { 
          subject: 'Thank You for Your Visit!', 
          body: `Hi {{name}},

Thank you for visiting {{company}} today!

📋 YOUR VISIT SUMMARY:
• Provider: {{variables.providerName}}
• Services: {{variables.services}}

💊 PRESCRIPTIONS:
{{variables.prescriptions}}

📅 FOLLOW-UP:
Your next appointment: {{variables.nextAppointment}}

[Schedule Follow-up]

Questions? Reply to this email or call us.

Take care!

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── EDUCATION & TRAINING ─────────────────────────────────────────────────────
  education_course_enrollment: {
    key: 'education_course_enrollment',
    name: 'Education Course Enrollment',
    description: 'Onboard students for online courses with welcome messages and progress nudges.',
    category: 'education',
    icon: 'school',
    color: '#F97316',
    useCases: ['Course enrollment', 'Student onboarding', 'Progress reminders', 'Certificate delivery'],
    defaultTriggerType: 'new_lead',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'send_email', 
        name: 'Course Welcome', 
        description: 'Send course welcome email',
        actionConfig: { 
          subject: 'Welcome to {{variables.courseName}}! 🎓', 
          body: `Hi {{name}},

Welcome to {{variables.courseName}}!

📚 COURSE DETAILS:
• Duration: {{variables.courseDuration}}
• Lessons: {{variables.totalLessons}}
• Certificate: Included

🚀 GETTING STARTED:
1. Access your course dashboard
2. Complete lesson 1
3. Join the community forum

[Start Learning]

Happy learning!

The {{company}} Team` 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'add_tag', 
        name: 'Tag: Student', 
        actionConfig: { tagName: 'Student' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 3 days', 
        actionConfig: { duration: 3, unit: 'days' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_email', 
        name: 'Progress Check', 
        description: 'Check on student progress',
        actionConfig: { 
          subject: 'How\'s Your Learning Going?', 
          body: `Hi {{name}},

Just checking in on your progress!

📊 YOUR STATS:
• Lessons completed: {{variables.lessonsCompleted}}
• Time spent: {{variables.timeSpent}}
• Progress: {{variables.progress}}%

💡 TIP:
Students who complete 1 lesson per day are 2x more likely to finish the course!

[Continue Learning]

Keep up the great work!

The {{company}} Team` 
        } 
      },
    ],
  },

  // ── TWITTER/X AUTOMATION ─────────────────────────────────────────────────────
  twitter_lead_capture: {
    key: 'twitter_lead_capture',
    name: 'Twitter Lead Capture & Nurturing',
    description: 'Automatically capture leads from Twitter hashtags, keywords, and mentions, then nurture them with automated engagement.',
    category: 'twitter',
    icon: 'twitter',
    color: '#1DA1F2',
    useCases: ['Lead generation', 'Brand monitoring', 'Social engagement', 'Customer support'],
    defaultTriggerType: 'manual',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'search_twitter', 
        name: 'Search Twitter for Leads', 
        description: 'Search for leads using hashtags or keywords',
        actionConfig: { 
          query: '#marketing OR #SaaS OR #startup',
          maxResults: 10 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'wait', 
        name: 'Wait 1 hour', 
        actionConfig: { duration: 1, unit: 'hours' } 
      },
      { 
        stepOrder: 2, 
        actionType: 'follow_twitter', 
        name: 'Follow New Leads', 
        description: 'Auto-follow leads from Twitter search',
        actionConfig: { 
          username: '{{lead.twitter}}' 
        } 
      },
      { 
        stepOrder: 3, 
        actionType: 'wait', 
        name: 'Wait 2 days', 
        actionConfig: { duration: 2, unit: 'days' } 
      },
      { 
        stepOrder: 4, 
        actionType: 'send_email', 
        name: 'Welcome Email', 
        description: 'Send welcome email to new Twitter lead',
        actionConfig: { 
          subject: 'Hi {{name}}! I noticed you\'re into {{variables.searchQuery}}',
          body: `Hi {{name}},

I came across your tweets about {{variables.searchQuery}} and wanted to reach out!

We help businesses like yours with:

• Lead generation from social media
• Automated engagement campaigns
• Social media monitoring

Would you be open to a quick 15-minute chat to see if we can help?

Best regards,
{{variables.senderName}}` 
        } 
      },
      { 
        stepOrder: 5, 
        actionType: 'wait', 
        name: 'Wait 3 days', 
        actionConfig: { duration: 3, unit: 'days' } 
      },
      { 
        stepOrder: 6, 
        actionType: 'send_twitter', 
        name: 'Send Follow-up Tweet', 
        description: 'Send a friendly follow-up tweet',
        actionConfig: { 
          tweetText: 'Hi {{name}}! Just checking in - would love to hear about your {{variables.searchQuery}} goals! 🚀' 
        } 
      },
    ],
  },

  twitter_brand_monitoring: {
    key: 'twitter_brand_monitoring',
    name: 'Brand Mention Monitoring',
    description: 'Monitor brand mentions and automatically engage with customers who mention your brand.',
    category: 'twitter',
    icon: 'chat',
    color: '#1DA1F2',
    useCases: ['Brand monitoring', 'Customer support', 'Social listening', 'Engagement'],
    defaultTriggerType: 'manual',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'search_twitter', 
        name: 'Monitor Brand Mentions', 
        description: 'Search for mentions of your brand',
        actionConfig: { 
          query: '@{{variables.brandHandle}} OR #{{variables.brandName}}',
          maxResults: 10 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'like_twitter', 
        name: 'Like Brand Mentions', 
        description: 'Auto-like tweets mentioning your brand',
        actionConfig: { 
          tweetId: '{{variables.tweetId}}' 
        } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 30 minutes', 
        actionConfig: { duration: 30, unit: 'minutes' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_twitter', 
        name: 'Thank You Tweet', 
        description: 'Send a thank you tweet to mentioners',
        actionConfig: { 
          tweetText: 'Thanks for the mention, {{lead.name}}! We appreciate your support. 🙏' 
        } 
      },
      { 
        stepOrder: 4, 
        actionType: 'wait', 
        name: 'Wait 1 day', 
        actionConfig: { duration: 1, unit: 'days' } 
      },
      { 
        stepOrder: 5, 
        actionType: 'send_email', 
        name: 'Customer Appreciation Email', 
        description: 'Send appreciation email to brand advocates',
        actionConfig: { 
          subject: 'Thank You for Being a Valued Customer! 🎁',
          body: `Hi {{name}},

We saw your tweet about {{variables.brandName}} and wanted to say thank you!

Your support means the world to us. As a token of our appreciation:

🎁 15% OFF YOUR NEXT ORDER
Use code: APPRECIATE15

[Shop Now]

With gratitude,
The {{company}} Team` 
        } 
      },
    ],
  },

  twitter_customer_support: {
    key: 'twitter_customer_support',
    name: 'Twitter Customer Support',
    description: 'Monitor support-related tweets and automatically respond with helpful information.',
    category: 'twitter',
    icon: 'support',
    color: '#1DA1F2',
    useCases: ['Customer support', 'Issue resolution', 'FAQ responses', 'Support ticket creation'],
    defaultTriggerType: 'manual',
    steps: [
      { 
        stepOrder: 0, 
        actionType: 'search_twitter', 
        name: 'Search Support Keywords', 
        description: 'Search for support-related tweets',
        actionConfig: { 
          query: 'help @{{variables.brandHandle}} OR support @{{variables.brandHandle}}',
          maxResults: 10 
        } 
      },
      { 
        stepOrder: 1, 
        actionType: 'send_twitter', 
        name: 'Auto-Response Tweet', 
        description: 'Send automated response to support tweet',
        actionConfig: { 
          tweetText: 'Hi {{lead.name}}! We\'re here to help. Please DM us with your issue and we\'ll get back to you shortly. 🚀' 
        } 
      },
      { 
        stepOrder: 2, 
        actionType: 'wait', 
        name: 'Wait 2 hours', 
        actionConfig: { duration: 2, unit: 'hours' } 
      },
      { 
        stepOrder: 3, 
        actionType: 'send_twitter', 
        name: 'Follow-up DM', 
        description: 'Send follow-up direct message',
        actionConfig: { 
          tweetText: 'Just checking in - did we resolve your issue? Let us know if you need anything else!' 
        } 
      },
    ],
  },
};

// ── Template Helper Functions ───────────────────────────────────────────────────

/**
 * Get all available workflow templates grouped by category
 */
export function getWorkflowTemplatesByCategory(): Record<string, WorkflowTemplate[]> {
  const categories: Record<string, WorkflowTemplate[]> = {};
  
  for (const template of Object.values(WORKFLOW_TEMPLATES)) {
    if (!categories[template.category]) {
      categories[template.category] = [];
    }
    categories[template.category].push(template);
  }
  
  return categories;
}

// ── TWITTER AUTOMATION TEMPLATES ───────────────────────────────────────────────

/**
 * Get template categories with metadata
 */
export function getTemplateCategories(): { key: string; name: string; icon: string; color: string; description: string }[] {
  return [
    { key: 'gym_fitness', name: 'Gym & Fitness', icon: 'fitness_center', color: '#10B981', description: 'Membership management, renewals, and member engagement' },
    { key: 'restaurant', name: 'Restaurant', icon: 'restaurant', color: '#F59E0B', description: 'Reservations, events, and customer feedback' },
    { key: 'real_estate', name: 'Real Estate', icon: 'home', color: '#3B82F6', description: 'Buyer and seller journey automation' },
    { key: 'ecommerce', name: 'E-commerce', icon: 'shopping_cart', color: '#8B5CF6', description: 'Cart recovery, post-purchase, and loyalty' },
    { key: 'consulting', name: 'Consulting', icon: 'business_center', color: '#EC4899', description: 'Lead nurturing and client onboarding' },
    { key: 'saas', name: 'SaaS & Technology', icon: 'cloud', color: '#06B6D4', description: 'Trial conversion and user onboarding' },
    { key: 'healthcare', name: 'Healthcare', icon: 'medical_services', color: '#EF4444', description: 'Appointment reminders and patient care' },
    { key: 'education', name: 'Education', icon: 'school', color: '#F97316', description: 'Course enrollment and student engagement' },
    { key: 'twitter', name: 'Twitter/X Automation', icon: 'twitter', color: '#1DA1F2', description: 'Social media engagement and lead generation' },
  ];
}

/**
 * Create a workflow from a template
 */
export async function createWorkflowFromTemplate(
  templateKey: string,
  organizationId: string,
  customizations?: {
    name?: string;
    description?: string;
    triggerType?: TriggerType;
    leadFilter?: any;
    leadFilterType?: 'any' | 'all';
    stepCustomizations?: Record<number, Partial<WorkflowTemplateStep>>;
  }
): Promise<any> {
  const template = WORKFLOW_TEMPLATES[templateKey];
  if (!template) {
    throw new Error(`Template not found: ${templateKey}`);
  }

  // Apply customizations to steps
  const steps = template.steps.map((step) => {
    const customStep = customizations?.stepCustomizations?.[step.stepOrder];
    return {
      ...step,
      ...customStep,
      actionConfig: {
        ...step.actionConfig,
        ...(customStep?.actionConfig || {}),
      },
    };
  });

  const workflow = await prisma.workflow.create({
    data: {
      name: customizations?.name || template.name,
      description: customizations?.description || template.description,
      triggerType: customizations?.triggerType || template.defaultTriggerType,
      isActive: false,
      isTemplate: false,
      templateCategory: template.category,
      leadFilter: customizations?.leadFilter || template.defaultLeadFilter ? JSON.stringify(customizations?.leadFilter || template.defaultLeadFilter) : null,
      leadFilterType: customizations?.leadFilterType || 'any',
      organizationId,
      steps: {
        create: steps.map((step) => ({
          stepOrder: step.stepOrder,
          actionType: step.actionType,
          name: step.name,
          description: step.description,
          actionConfig: JSON.stringify(step.actionConfig),
          conditionType: step.conditionType,
          conditionConfig: step.conditionConfig ? JSON.stringify(step.conditionConfig) : null,
        })),
      },
    },
    include: {
      steps: true,
    },
  });

  return workflow;
}

/**
 * Get workflow execution logs with pagination and limit
 */
export async function getWorkflowExecutionLogs(
  organizationId: string,
  options?: {
    workflowId?: string;
    executionId?: string;
    level?: 'info' | 'success' | 'warning' | 'error' | 'debug';
    limit?: number;
    offset?: number;
  }
): Promise<{ logs: any[]; total: number }> {
  const limit = Math.min(options?.limit || 100, 1000); // Max 1000 logs per request
  const offset = options?.offset || 0;

  const where: any = {};
  
  if (options?.workflowId) {
    where.workflowId = options.workflowId;
  }
  
  if (options?.executionId) {
    where.executionId = options.executionId;
  }
  
  if (options?.level) {
    where.level = options.level;
  }

  // Only get logs for workflows in the organization
  if (!options?.executionId) {
    where.workflow = { organizationId };
  }

  const [logs, total] = await Promise.all([
    prisma.workflowExecutionLog.findMany({
      where,
      include: {
        execution: {
          select: {
            id: true,
            workflowId: true,
            leadId: true,
            status: true,
          },
        },
        step: {
          select: {
            id: true,
            name: true,
            actionType: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.workflowExecutionLog.count({ where }),
  ]);

  return { logs, total };
}

/**
 * Clean up old execution logs (retention policy)
 */
export async function cleanupOldExecutionLogs(organizationId: string, retentionDays: number = 90): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

  const result = await prisma.workflowExecutionLog.deleteMany({
    where: {
      workflow: { organizationId },
      createdAt: { lt: cutoffDate },
    },
  });

  return result.count;
}

// ── Twitter Action Handlers ──────────────────────────────────────────────────

async function actionSendTwitter(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const { prisma } = await import('./prisma');
  const { decrypt } = await import('./encryption');
  const { postTweet } = await import('./twitter-oauth');
  
  const lead = context.lead;
  
  // Replace variables in tweet text
  let tweetText = config.tweetText || '';
  tweetText = replaceVariables(tweetText, context);
  
  // Get Twitter account for organization
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId: context.organizationId,
      isActive: true,
    },
  });
  
  if (!twitterAccount) {
    throw new Error('Twitter account not connected or inactive');
  }
  
  // Decrypt access token
  const accessToken = decrypt(twitterAccount.accessToken);
  
  // Post tweet
  const result = await postTweet(accessToken, tweetText);
  
  if (!result) {
    throw new Error('Failed to post tweet');
  }
  
  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'twitter_post',
      title: `Tweet posted: ${tweetText.substring(0, 50)}${tweetText.length > 50 ? '...' : ''}`,
      data: JSON.stringify({ tweetId: result.id, text: tweetText }),
    },
  });
  
  return { success: true, tweetId: result.id, text: tweetText };
}

async function actionSendTwitterDM(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const { prisma } = await import('./prisma');
  const { decrypt } = await import('./encryption');

  // Get Twitter account for organization
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId: context.organizationId,
      isActive: true,
    },
  });

  if (!twitterAccount) {
    throw new Error('Twitter account not connected or inactive');
  }

  // Decrypt access token
  const accessToken = decrypt(twitterAccount.accessToken);

  // Resolve the recipient handle from config or the lead's Twitter field
  let targetUsername = replaceVariables(config.username || '', context);
  if (!targetUsername) {
    targetUsername = (context.lead?.twitter || '')
      .replace(/^https?:\/\/(www\.)?twitter\.com\//, '')
      .replace(/^@/, '');
  }

  if (!targetUsername) {
    throw new Error('No Twitter username specified');
  }

  // Look up the recipient's numeric user id
  const userResponse = await fetch(`https://api.twitter.com/2/users/by/username/${targetUsername}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!userResponse.ok) {
    throw new Error(`Failed to get user ID: ${userResponse.statusText}`);
  }

  const userData = await userResponse.json();
  const recipientId = userData.data?.id;

  if (!recipientId) {
    throw new Error(`Twitter user @${targetUsername} not found`);
  }

  // Replace variables in the message body
  const message = replaceVariables(config.message || '', context);

  if (!message) {
    throw new Error('No message specified');
  }

  // Create a DM conversation and send the message (Twitter API v2)
  const dmResponse = await fetch('https://api.twitter.com/2/dm_conversations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      conversation_type: 'New',
      participant_ids: [twitterAccount.platformAccountId, recipientId],
      message: { text: message },
    }),
  });

  if (!dmResponse.ok) {
    const error = await dmResponse.json().catch(() => ({} as any));
    throw new Error(`Failed to send DM: ${error.errors?.[0]?.message || dmResponse.statusText}`);
  }

  const dmData = await dmResponse.json();

  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'twitter_dm_sent',
      title: `Direct message sent to @${targetUsername}`,
      data: JSON.stringify({ username: targetUsername, message, conversationId: dmData.data?.id }),
    },
  });

  return { success: true, username: targetUsername, conversationId: dmData.data?.id };
}

async function actionFollowTwitter(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const { prisma } = await import('./prisma');
  const { decrypt } = await import('./encryption');
  const { followUser } = await import('./twitter-oauth');

  // Get Twitter account for organization
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId: context.organizationId,
      isActive: true,
    },
  });
  
  if (!twitterAccount) {
    throw new Error('Twitter account not connected or inactive');
  }
  
  // Decrypt access token
  const accessToken = decrypt(twitterAccount.accessToken);
  
  // Get target user from config or lead's Twitter handle
  let targetUsername = config.username || '';
  targetUsername = replaceVariables(targetUsername, context);
  
  if (!targetUsername) {
    // Try to get from lead's Twitter field
    targetUsername = context.lead.twitter || '';
    if (targetUsername) {
      // Extract username from URL
      targetUsername = targetUsername.replace(/^https?:\/\/(www\.)?twitter\.com\//, '').replace(/^@/, '');
    }
  }
  
  if (!targetUsername) {
    throw new Error('No Twitter username specified');
  }
  
  // Get user ID from username
  const userResponse = await fetch(`https://api.twitter.com/2/users/by/username/${targetUsername}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!userResponse.ok) {
    throw new Error(`Failed to get user ID: ${userResponse.statusText}`);
  }
  
  const userData = await userResponse.json();
  const targetUserId = userData.data.id;
  
  // Follow user
  const result = await followUser(accessToken, targetUserId);
  
  if (!result) {
    throw new Error('Failed to follow user');
  }
  
  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'twitter_follow',
      title: `Followed @${targetUsername}`,
      data: JSON.stringify({ username: targetUsername }),
    },
  });
  
  return { success: true, username: targetUsername };
}

async function actionLikeTwitter(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const { prisma } = await import('./prisma');
  const { decrypt } = await import('./encryption');
  const { likeTweet } = await import('./twitter-oauth');
  
  // Get Twitter account for organization
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId: context.organizationId,
      isActive: true,
    },
  });
  
  if (!twitterAccount) {
    throw new Error('Twitter account not connected or inactive');
  }
  
  // Decrypt access token
  const accessToken = decrypt(twitterAccount.accessToken);
  
  // Get tweet ID from config or lead's Twitter field
  let tweetId = config.tweetId || '';
  tweetId = replaceVariables(tweetId, context);
  
  if (!tweetId) {
    throw new Error('No tweet ID specified');
  }
  
  // Like tweet
  const result = await likeTweet(accessToken, tweetId);
  
  if (!result) {
    throw new Error('Failed to like tweet');
  }
  
  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'twitter_like',
      title: `Liked tweet ${tweetId}`,
      data: JSON.stringify({ tweetId }),
    },
  });
  
  return { success: true, tweetId };
}

async function actionSearchTwitter(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const { prisma } = await import('./prisma');
  const { decrypt } = await import('./encryption');
  const { searchTweets } = await import('./twitter-oauth');
  
  // Get Twitter account for organization
  const twitterAccount = await prisma.socialAccount.findFirst({
    where: {
      platform: 'twitter',
      organizationId: context.organizationId,
      isActive: true,
    },
  });
  
  if (!twitterAccount) {
    throw new Error('Twitter account not connected or inactive');
  }
  
  // Decrypt access token
  const accessToken = decrypt(twitterAccount.accessToken);
  
  // Get search query from config
  let query = config.query || '';
  query = replaceVariables(query, context);
  
  if (!query) {
    throw new Error('No search query specified');
  }
  
  // Search tweets
  const maxResults = config.maxResults || 10;
  const tweets = await searchTweets(accessToken, query, maxResults);
  
  // Create leads from tweet authors
  const createdLeads = [];
  for (const tweet of tweets) {
    const email = `${tweet.author_id}@twitter.com`;
    
    // Check if lead already exists
    const existingLead = await prisma.lead.findFirst({
      where: {
        email,
        organizationId: context.organizationId,
      },
    });
    
    if (!existingLead) {
      const newLead = await prisma.lead.create({
        data: {
          name: `Twitter User ${tweet.author_id}`,
          email,
          title: `Engaged with: ${query}`,
          company: null,
          location: null,
          twitter: `https://twitter.com/${tweet.author_id}`,
          source: 'TWITTER',
          pipelineStage: 'INBOUND',
          organizationId: context.organizationId,
        },
      });
      createdLeads.push(newLead);
    }
  }
  
  // Create activity
  await prisma.leadActivity.create({
    data: {
      leadId: context.leadId,
      type: 'twitter_search',
      title: `Twitter search: ${query}`,
      data: JSON.stringify({ query, results: tweets.length, createdLeads: createdLeads.length }),
    },
  });
  
  return { success: true, query, results: tweets.length, createdLeads: createdLeads.length };
}
