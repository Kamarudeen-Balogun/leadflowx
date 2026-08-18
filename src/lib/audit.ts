/**
 * Audit Logging System
 * 
 * Lightweight audit logging for key actions in LeadFlowX.
 * Uses the existing LeadActivity model for storage.
 */

import { prisma } from '@/lib/prisma'

// Audit action types
export type AuditAction =
  | 'lead_created'
  | 'lead_updated'
  | 'lead_deleted'
  | 'lead_imported'
  | 'email_sent'
  | 'email_opened'
  | 'email_clicked'
  | 'email_replied'
  | 'stage_changed'
  | 'deal_closed_won'
  | 'deal_closed_lost'
  | 'approval_requested'
  | 'approval_approved'
  | 'approval_rejected'
  | 'workflow_triggered'
  | 'workflow_completed'
  | 'workflow_failed'
  | 'settings_changed'
  | 'user_login'
  | 'user_logout'
  | 'organization_created'
  | 'subscription_changed'

// Audit log entry interface
export interface AuditLogEntry {
  action: AuditAction
  leadId?: string
  organizationId: string
  userId?: string
  userName?: string
  title: string
  description?: string
  metadata?: Record<string, unknown>
}

/**
 * Log an audit event
 */
export async function logAudit(entry: AuditLogEntry): Promise<void> {
  try {
    // If there's a leadId, use LeadActivity model
    if (entry.leadId) {
      await prisma.leadActivity.create({
        data: {
          leadId: entry.leadId,
          type: entry.action,
          title: entry.title,
          description: entry.description,
          data: entry.metadata ? JSON.stringify(entry.metadata) : null,
        },
      })
    } else {
      // For organization-level events, we could create a separate AuditLog table
      // For now, we'll use a simple approach with a notification-like structure
      // This can be enhanced later with a dedicated AuditLog table
      console.log(`[AUDIT] ${entry.action}: ${entry.title}`, {
        organizationId: entry.organizationId,
        userId: entry.userId,
        userName: entry.userName,
        description: entry.description,
        metadata: entry.metadata,
        timestamp: new Date().toISOString(),
      })
    }
  } catch (error) {
    console.error('Failed to log audit event:', error)
    // Don't throw - audit logging should not break the main flow
  }
}

/**
 * Minimal subset of the Prisma client that {@link getAuditLogs} touches.
 * Declared as an injectable dependency (defaulting to the real client) so the
 * SEC-005 tenant-scoping guard can be unit-tested without a live database.
 */
type AuditLogsDb = {
  lead: {
    findFirst: (args: unknown) => Promise<{ id: string } | null>
    findMany: (args: unknown) => Promise<Array<{ id: string }>>
  }
  leadActivity: {
    findMany: (args: unknown) => Promise<Array<Record<string, unknown>>>
    count: (args: unknown) => Promise<number>
  }
}

/**
 * Get audit logs for an organization
 */
export async function getAuditLogs(
  params: {
    organizationId: string
    leadId?: string
    action?: AuditAction
    limit?: number
    offset?: number
  },
  db: AuditLogsDb = prisma as unknown as AuditLogsDb,
) {
  const { organizationId, leadId, action, limit = 50, offset = 0 } = params

  try {
    // If leadId is provided, get LeadActivity records.
    //
    // SECURITY (SEC-005): LeadActivity has no organizationId column and Prisma
    // bypasses RLS, so querying by a caller-supplied leadId alone let any
    // authenticated user read another organization's lead activity (cross-tenant
    // IDOR). Verify the lead belongs to the caller's organization first; if it
    // does not, return an empty result rather than another tenant's data.
    if (leadId) {
      const lead = await db.lead.findFirst({
        where: { id: leadId, organizationId },
        select: { id: true },
      })
      if (!lead) {
        return { logs: [], total: 0, hasMore: false }
      }

      const where: Record<string, unknown> = { leadId }
      if (action) where.type = action

      const activities = await db.leadActivity.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      })

      const total = await db.leadActivity.count({ where })

      return {
        logs: activities.map(formatActivityLog),
        total,
        hasMore: offset + limit < total,
      }
    }

    // For organization-level logs, we need to get all leads for the org first
    // Then get their activities
    const leads = await db.lead.findMany({
      where: { organizationId },
      select: { id: true },
    })

    const leadIds = leads.map(l => l.id)

    if (leadIds.length === 0) {
      return { logs: [], total: 0, hasMore: false }
    }

    const where: Record<string, unknown> = { leadId: { in: leadIds } }
    if (action) where.type = action

    const activities = await db.leadActivity.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        lead: {
          select: { name: true, email: true },
        },
      },
    })

    const total = await db.leadActivity.count({ where })

    return {
      logs: activities.map(formatActivityLog),
      total,
      hasMore: offset + limit < total,
    }
  } catch (error) {
    console.error('Failed to get audit logs:', error)
    return { logs: [], total: 0, hasMore: false }
  }
}

/**
 * Format an activity log entry for display
 */
function formatActivityLog(activity: Record<string, unknown>) {
  let metadata = null
  if (activity.data && typeof activity.data === 'string') {
    try {
      metadata = JSON.parse(activity.data)
    } catch {
      metadata = activity.data
    }
  }

  return {
    id: activity.id,
    action: activity.type,
    leadId: activity.leadId,
    leadName: (activity.lead as { name?: string })?.name || 'Unknown',
    leadEmail: (activity.lead as { email?: string })?.email || '',
    title: activity.title,
    description: activity.description,
    metadata,
    createdAt: activity.createdAt,
  }
}

/**
 * Get action type display info
 */
export function getActionInfo(action: string): { label: string; color: string; icon: string } {
  const actionMap: Record<string, { label: string; color: string; icon: string }> = {
    lead_created: { label: 'Lead Created', color: 'primary', icon: 'person_add' },
    lead_updated: { label: 'Lead Updated', color: 'secondary', icon: 'edit' },
    lead_deleted: { label: 'Lead Deleted', color: 'error', icon: 'delete' },
    lead_imported: { label: 'Lead Imported', color: 'primary', icon: 'upload' },
    email_sent: { label: 'Email Sent', color: 'tertiary', icon: 'mail' },
    email_opened: { label: 'Email Opened', color: 'tertiary', icon: 'mail_open' },
    email_clicked: { label: 'Link Clicked', color: 'tertiary', icon: 'link' },
    email_replied: { label: 'Email Reply', color: 'tertiary', icon: 'reply' },
    stage_changed: { label: 'Stage Changed', color: 'warning', icon: 'swap_vert' },
    deal_closed_won: { label: 'Deal Won', color: 'success', icon: 'check_circle' },
    deal_closed_lost: { label: 'Deal Lost', color: 'error', icon: 'cancel' },
    approval_requested: { label: 'Approval Requested', color: 'warning', icon: 'pending' },
    approval_approved: { label: 'Approved', color: 'success', icon: 'check' },
    approval_rejected: { label: 'Rejected', color: 'error', icon: 'block' },
    workflow_triggered: { label: 'Workflow Started', color: 'secondary', icon: 'play_arrow' },
    workflow_completed: { label: 'Workflow Completed', color: 'success', icon: 'done_all' },
    workflow_failed: { label: 'Workflow Failed', color: 'error', icon: 'error' },
    settings_changed: { label: 'Settings Changed', color: 'secondary', icon: 'settings' },
    user_login: { label: 'User Login', color: 'primary', icon: 'login' },
    user_logout: { label: 'User Logout', color: 'secondary', icon: 'logout' },
    organization_created: { label: 'Organization Created', color: 'primary', icon: 'business' },
    subscription_changed: { label: 'Subscription Changed', color: 'warning', icon: 'card_membership' },
  }

  return actionMap[action] || { label: action, color: 'secondary', icon: 'info' }
}

/**
 * Helper to log lead creation
 */
export async function logLeadCreated(
  leadId: string,
  organizationId: string,
  leadName: string,
  source?: string
) {
  await logAudit({
    action: 'lead_created',
    leadId,
    organizationId,
    title: `New lead: ${leadName}`,
    description: source ? `Added via ${source}` : undefined,
    metadata: { source },
  })
}

/**
 * Helper to log email sent
 */
export async function logEmailSent(
  leadId: string,
  organizationId: string,
  subject: string,
  trackingId?: string
) {
  await logAudit({
    action: 'email_sent',
    leadId,
    organizationId,
    title: 'Email sent',
    description: subject,
    metadata: { trackingId },
  })
}

/**
 * Helper to log stage change
 */
export async function logStageChanged(
  leadId: string,
  organizationId: string,
  fromStage: string,
  toStage: string
) {
  await logAudit({
    action: 'stage_changed',
    leadId,
    organizationId,
    title: 'Pipeline stage changed',
    description: `${fromStage} → ${toStage}`,
    metadata: { fromStage, toStage },
  })
}

/**
 * Helper to log deal closed
 */
export async function logDealClosed(
  leadId: string,
  organizationId: string,
  won: boolean,
  value?: number
) {
  await logAudit({
    action: won ? 'deal_closed_won' : 'deal_closed_lost',
    leadId,
    organizationId,
    title: won ? 'Deal won! 🎉' : 'Deal lost',
    description: value ? `Value: $${value.toLocaleString()}` : undefined,
    metadata: { won, value },
  })
}

/**
 * Helper to log approval action
 */
export async function logApprovalAction(
  leadId: string | undefined,
  organizationId: string,
  approved: boolean,
  actionType: string,
  reason?: string
) {
  await logAudit({
    action: approved ? 'approval_approved' : 'approval_rejected',
    leadId,
    organizationId,
    title: approved ? 'Action approved' : 'Action rejected',
    description: `${actionType}${reason ? `: ${reason}` : ''}`,
    metadata: { actionType, reason },
  })
}