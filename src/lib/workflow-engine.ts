/**
 * Workflow Engine - Core automation engine for LeadFlowX
 * Handles workflow execution, triggers, and action processing
 */

import { prisma } from './prisma';
import { sendEmail } from './email-service';
import { createNotification } from './notifications';

// ── Types ────────────────────────────────────────────────────────────────────

export type TriggerType = 'new_lead' | 'status_change' | 'time_based' | 'manual' | 'tag_added';
export type ActionType = 'send_email' | 'update_status' | 'wait' | 'condition' | 'add_tag' | 'notify' | 'web_request';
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
      const result = await executeActionWithRetry(step.actionType as ActionType, step.actionConfig ? JSON.parse(step.actionConfig) : {}, context, step.id);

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
    case 'minutes':
      waitMs = duration * 60 * 1000;
      break;
    case 'hours':
      waitMs = duration * 60 * 60 * 1000;
      break;
    case 'days':
      waitMs = duration * 24 * 60 * 60 * 1000;
      break;
    default:
      waitMs = duration * 60 * 60 * 1000;
  }

  // For now, we'll just wait (in production, this should be handled by a job queue)
  await new Promise((resolve) => setTimeout(resolve, Math.min(waitMs, 60000))); // Cap at 1 minute for safety

  return { waited: true, duration, unit };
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

async function actionWebRequest(config: ActionConfig, context: WorkflowContext): Promise<any> {
  const url = replaceVariables(config.url || '', context);
  const method = config.method || 'POST';
  const headers = config.headers || {};
  const body = config.body_data ? JSON.parse(replaceVariables(JSON.stringify(config.body_data), context)) : undefined;

  if (!url) {
    throw new Error('No URL specified');
  }

  const response = await fetch(url, {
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

export const WORKFLOW_TEMPLATES = {
  gym_fitness: {
    name: 'Gym/Fitness Membership',
    description: 'Automated workflow for gym membership management',
    category: 'gym',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Welcome Email', actionConfig: JSON.stringify({ subject: 'Welcome to {{company}}!', body: 'Hi {{name}},\n\nWelcome to our gym! We\'re excited to have you.\n\nBest regards,\nThe Team' }) },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 1 day', actionConfig: JSON.stringify({ duration: 1, unit: 'days' }) },
      { stepOrder: 2, actionType: 'send_email', name: 'Tips Email', actionConfig: JSON.stringify({ subject: '5 Tips for Your First Week', body: 'Hi {{name}},\n\nHere are 5 tips to get started...' }) },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 3 days', actionConfig: JSON.stringify({ duration: 3, unit: 'days' }) },
      { stepOrder: 4, actionType: 'send_email', name: 'Membership Offer', actionConfig: JSON.stringify({ subject: 'Special Membership Offer', body: 'Hi {{name}},\n\nWe have a special offer for you...' }) },
    ],
  },
  real_estate: {
    name: 'Real Estate Inquiry',
    description: 'Automated workflow for property inquiries',
    category: 'real_estate',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Property Details', actionConfig: JSON.stringify({ subject: 'Property Details You Requested', body: 'Hi {{name}},\n\nThank you for your interest...' }) },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 2 hours', actionConfig: JSON.stringify({ duration: 2, unit: 'hours' }) },
      { stepOrder: 2, actionType: 'send_email', name: 'Schedule Viewing', actionConfig: JSON.stringify({ subject: 'Schedule a Viewing', body: 'Hi {{name}},\n\nWould you like to schedule a viewing?' }) },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 1 day', actionConfig: JSON.stringify({ duration: 1, unit: 'days' }) },
      { stepOrder: 4, actionType: 'notify', name: 'Follow-up Reminder', actionConfig: JSON.stringify({ notificationType: 'reminder', notificationTitle: 'Follow-up with {{name}}', notificationMessage: 'Time to follow up with this lead' }) },
    ],
  },
  ecommerce: {
    name: 'E-commerce Cart Recovery',
    description: 'Automated workflow for cart abandonment recovery',
    category: 'ecommerce',
    steps: [
      { stepOrder: 0, actionType: 'wait', name: 'Wait 1 hour', actionConfig: JSON.stringify({ duration: 1, unit: 'hours' }) },
      { stepOrder: 1, actionType: 'send_email', name: 'Cart Reminder', actionConfig: JSON.stringify({ subject: 'You left something in your cart', body: 'Hi {{name}},\n\nYou have items waiting in your cart...' }) },
      { stepOrder: 2, actionType: 'wait', name: 'Wait 24 hours', actionConfig: JSON.stringify({ duration: 24, unit: 'hours' }) },
      { stepOrder: 3, actionType: 'send_email', name: 'Discount Offer', actionConfig: JSON.stringify({ subject: 'Special 10% Off for You', body: 'Hi {{name}},\n\nHere\'s a special discount for you...' }) },
      { stepOrder: 4, actionType: 'wait', name: 'Wait 48 hours', actionConfig: JSON.stringify({ duration: 48, unit: 'hours' }) },
      { stepOrder: 5, actionType: 'send_email', name: 'Final Reminder', actionConfig: JSON.stringify({ subject: 'Last Chance: Your Cart Items', body: 'Hi {{name}},\n\nThis is your last chance...' }) },
    ],
  },
  consulting: {
    name: 'Consulting Inquiry',
    description: 'Automated workflow for consulting service inquiries',
    category: 'consulting',
    steps: [
      { stepOrder: 0, actionType: 'send_email', name: 'Discovery Call Booking', actionConfig: JSON.stringify({ subject: 'Book Your Discovery Call', body: 'Hi {{name}},\n\nThank you for your interest. Let\'s schedule a call...' }) },
      { stepOrder: 1, actionType: 'wait', name: 'Wait 2 days', actionConfig: JSON.stringify({ duration: 2, unit: 'days' }) },
      { stepOrder: 2, actionType: 'send_email', name: 'Case Studies', actionConfig: JSON.stringify({ subject: 'Case Studies: How We\'ve Helped Others', body: 'Hi {{name}},\n\nHere are some case studies...' }) },
      { stepOrder: 3, actionType: 'wait', name: 'Wait 5 days', actionConfig: JSON.stringify({ duration: 5, unit: 'days' }) },
      { stepOrder: 4, actionType: 'send_email', name: 'Follow-up', actionConfig: JSON.stringify({ subject: 'Any Questions?', body: 'Hi {{name}},\n\nI wanted to follow up...' }) },
    ],
  },
};

export async function createWorkflowFromTemplate(
  templateKey: keyof typeof WORKFLOW_TEMPLATES,
  organizationId: string,
  customizations?: Partial<typeof WORKFLOW_TEMPLATES.gym_fitness>
): Promise<any> {
  const template = WORKFLOW_TEMPLATES[templateKey];
  if (!template) {
    throw new Error('Template not found');
  }

  const workflow = await prisma.workflow.create({
    data: {
      name: customizations?.name || template.name,
      description: customizations?.description || template.description,
      triggerType: 'new_lead',
      isActive: false,
      isTemplate: false,
      templateCategory: template.category,
      organizationId,
      steps: {
        create: template.steps.map((step) => ({
          stepOrder: step.stepOrder,
          actionType: step.actionType,
          name: step.name,
          actionConfig: step.actionConfig,
        })),
      },
    },
    include: {
      steps: true,
    },
  });

  return workflow;
}