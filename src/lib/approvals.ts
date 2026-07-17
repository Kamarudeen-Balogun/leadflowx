/**
 * Human Review System - Approval Workflow Logic
 * 
 * This module handles the approval workflow for actions that require human review.
 * It supports manual/automatic toggle modes and integrates with the notification system.
 */

import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

// Action types that can require approval
export type ApprovalActionType = 
  | 'send_email'      // Sending an outreach email
  | 'close_deal'      // Closing a deal (won/lost)
  | 'change_stage'    // Changing pipeline stage
  | 'add_tag'         // Adding tags to a lead
  | 'delete_lead'     // Deleting a lead
  | 'bulk_action'     // Bulk operations on multiple leads

// Approval request status
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired'

// Priority levels
export type ApprovalPriority = 0 | 1 | 2 // 0=normal, 1=high, 2=urgent

// Interface for approval request data
export interface ApprovalRequestData {
  actionType: ApprovalActionType
  actionData: Record<string, any>
  leadId?: string
  leadName?: string
  leadEmail?: string
  organizationId: string
  priority?: ApprovalPriority
  requestedBy?: string
  expiresAt?: Date
  reason?: string
}

// Interface for organization settings
export interface OrganizationAutomationSettings {
  autoEnrich: boolean
  autoScore: boolean
  autoDraft: boolean
  autoSend: boolean
  emailApprovalRequired: boolean
  emailApprovalMinScore: number
  closeApprovalRequired: boolean
  stageChangeApprovalRequired: boolean
  notifyOnNewLead: boolean
  notifyOnHighIntent: boolean
  notifyOnEmailReply: boolean
  notifyOnApprovalRequest: boolean
}

/**
 * Get or create organization settings with defaults
 */
export async function getOrganizationSettings(organizationId: string): Promise<OrganizationAutomationSettings> {
  let settings = await prisma.organizationSettings.findUnique({
    where: { organizationId }
  })

  if (!settings) {
    // Create default settings
    settings = await prisma.organizationSettings.create({
      data: { organizationId }
    })
  }

  return {
    autoEnrich: settings.autoEnrich,
    autoScore: settings.autoScore,
    autoDraft: settings.autoDraft,
    autoSend: settings.autoSend,
    emailApprovalRequired: settings.emailApprovalRequired,
    emailApprovalMinScore: settings.emailApprovalMinScore,
    closeApprovalRequired: settings.closeApprovalRequired,
    stageChangeApprovalRequired: settings.stageChangeApprovalRequired,
    notifyOnNewLead: settings.notifyOnNewLead,
    notifyOnHighIntent: settings.notifyOnHighIntent,
    notifyOnEmailReply: settings.notifyOnEmailReply,
    notifyOnApprovalRequest: settings.notifyOnApprovalRequest,
  }
}

/**
 * Update organization settings
 */
export async function updateOrganizationSettings(
  organizationId: string,
  updates: Partial<OrganizationAutomationSettings>
): Promise<OrganizationAutomationSettings> {
  const settings = await prisma.organizationSettings.upsert({
    where: { organizationId },
    update: {
      autoEnrich: updates.autoEnrich ?? undefined,
      autoScore: updates.autoScore ?? undefined,
      autoDraft: updates.autoDraft ?? undefined,
      autoSend: updates.autoSend ?? undefined,
      emailApprovalRequired: updates.emailApprovalRequired ?? undefined,
      emailApprovalMinScore: updates.emailApprovalMinScore ?? undefined,
      closeApprovalRequired: updates.closeApprovalRequired ?? undefined,
      stageChangeApprovalRequired: updates.stageChangeApprovalRequired ?? undefined,
      notifyOnNewLead: updates.notifyOnNewLead ?? undefined,
      notifyOnHighIntent: updates.notifyOnHighIntent ?? undefined,
      notifyOnEmailReply: updates.notifyOnEmailReply ?? undefined,
      notifyOnApprovalRequest: updates.notifyOnApprovalRequest ?? undefined,
    },
    create: {
      organizationId,
      ...updates
    }
  })

  return getOrganizationSettings(organizationId)
}

/**
 * Check if an action requires approval based on organization settings
 */
export async function requiresApproval(
  organizationId: string,
  actionType: ApprovalActionType,
  actionData?: Record<string, any>
): Promise<boolean> {
  const settings = await getOrganizationSettings(organizationId)

  switch (actionType) {
    case 'send_email':
      // Check if email approval is required
      if (!settings.emailApprovalRequired) return false
      
      // If auto-send is enabled, no approval needed
      if (settings.autoSend) return false
      
      // Check if lead score is high enough to auto-approve
      if (actionData?.leadScore && settings.emailApprovalMinScore) {
        return actionData.leadScore < settings.emailApprovalMinScore
      }
      
      return true

    case 'close_deal':
      return settings.closeApprovalRequired

    case 'change_stage':
      return settings.stageChangeApprovalRequired

    case 'delete_lead':
      // Always require approval for deletion
      return true

    case 'bulk_action':
      // Always require approval for bulk actions
      return true

    case 'add_tag':
      // Tags are usually safe, no approval needed
      return false

    default:
      return true
  }
}

/**
 * Create an approval request
 */
export async function createApprovalRequest(data: ApprovalRequestData): Promise<{ id: string }> {
  const request = await prisma.approvalRequest.create({
    data: {
      actionType: data.actionType,
      actionData: JSON.stringify(data.actionData),
      leadId: data.leadId,
      leadName: data.leadName,
      leadEmail: data.leadEmail,
      organizationId: data.organizationId,
      priority: data.priority ?? 0,
      requestedBy: data.requestedBy,
      expiresAt: data.expiresAt,
      reason: data.reason,
    }
  })

  // Send notification if enabled
  const settings = await getOrganizationSettings(data.organizationId)
  if (settings.notifyOnApprovalRequest) {
    await createNotification({
      type: 'approval_request',
      title: `Approval Required: ${formatActionType(data.actionType)}`,
      message: data.leadName 
        ? `Action pending for lead: ${data.leadName}`
        : `Action pending: ${formatActionType(data.actionType)}`,
      organizationId: data.organizationId,
      leadId: data.leadId,
      data: { approvalRequestId: request.id },
    })
  }

  return { id: request.id }
}

/**
 * Approve an approval request
 */
export async function approveRequest(
  requestId: string,
  reviewedBy: string,
  reason?: string
): Promise<{ success: boolean; actionData?: Record<string, any> }> {
  const request = await prisma.approvalRequest.findUnique({
    where: { id: requestId }
  })

  if (!request) {
    throw new Error('Approval request not found')
  }

  if (request.status !== 'pending') {
    throw new Error(`Request already ${request.status}`)
  }

  // Update the request
  await prisma.approvalRequest.update({
    where: { id: requestId },
    data: {
      status: 'approved',
      reviewedBy,
      reviewedAt: new Date(),
      reason,
    }
  })

  // Return the action data so it can be executed
  return {
    success: true,
    actionData: JSON.parse(request.actionData)
  }
}

/**
 * Reject an approval request
 */
export async function rejectRequest(
  requestId: string,
  reviewedBy: string,
  reason?: string
): Promise<{ success: boolean }> {
  const request = await prisma.approvalRequest.findUnique({
    where: { id: requestId }
  })

  if (!request) {
    throw new Error('Approval request not found')
  }

  if (request.status !== 'pending') {
    throw new Error(`Request already ${request.status}`)
  }

  // Update the request
  await prisma.approvalRequest.update({
    where: { id: requestId },
    data: {
      status: 'rejected',
      reviewedBy,
      reviewedAt: new Date(),
      reason,
    }
  })

  return { success: true }
}

/**
 * Get pending approval requests for an organization
 */
export async function getPendingApprovals(
  organizationId: string,
  options?: {
    limit?: number
    offset?: number
    actionType?: ApprovalActionType
    priority?: ApprovalPriority
  }
): Promise<{
  requests: Array<{
    id: string
    actionType: string
    actionData: string
    leadId: string | null
    leadName: string | null
    leadEmail: string | null
    status: string
    priority: number
    reason: string | null
    createdAt: Date
    expiresAt: Date | null
  }>
  total: number
}> {
  const where: any = {
    organizationId,
    status: 'pending',
  }

  if (options?.actionType) {
    where.actionType = options.actionType
  }

  if (options?.priority !== undefined) {
    where.priority = options.priority
  }

  const [requests, total] = await Promise.all([
    prisma.approvalRequest.findMany({
      where,
      orderBy: [
        { priority: 'desc' },
        { createdAt: 'asc' }
      ],
      take: options?.limit ?? 20,
      skip: options?.offset ?? 0,
    }),
    prisma.approvalRequest.count({ where })
  ])

  // Check for expired requests
  const now = new Date()
  const expiredIds = requests
    .filter(r => r.expiresAt && r.expiresAt < now)
    .map(r => r.id)

  if (expiredIds.length > 0) {
    await prisma.approvalRequest.updateMany({
      where: { id: { in: expiredIds } },
      data: { status: 'expired' }
    })
  }

  return {
    requests: requests.filter(r => !expiredIds.includes(r.id)).map(r => ({
      id: r.id,
      actionType: r.actionType,
      actionData: r.actionData,
      leadId: r.leadId,
      leadName: r.leadName,
      leadEmail: r.leadEmail,
      status: r.status,
      priority: r.priority,
      reason: r.reason,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
    })),
    total: total - expiredIds.length
  }
}

/**
 * Get approval request by ID
 */
export async function getApprovalRequest(requestId: string) {
  return prisma.approvalRequest.findUnique({
    where: { id: requestId }
  })
}

/**
 * Get approval history for an organization
 */
export async function getApprovalHistory(
  organizationId: string,
  options?: {
    limit?: number
    offset?: number
    status?: ApprovalStatus
    actionType?: ApprovalActionType
  }
): Promise<{
  requests: Array<{
    id: string
    actionType: string
    actionData: string
    leadId: string | null
    leadName: string | null
    leadEmail: string | null
    status: string
    priority: number
    reason: string | null
    reviewedBy: string | null
    reviewedAt: Date | null
    createdAt: Date
  }>
  total: number
}> {
  const where: any = { organizationId }

  if (options?.status) {
    where.status = options.status
  }

  if (options?.actionType) {
    where.actionType = options.actionType
  }

  const [requests, total] = await Promise.all([
    prisma.approvalRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 20,
      skip: options?.offset ?? 0,
    }),
    prisma.approvalRequest.count({ where })
  ])

  return {
    requests: requests.map(r => ({
      id: r.id,
      actionType: r.actionType,
      actionData: r.actionData,
      leadId: r.leadId,
      leadName: r.leadName,
      leadEmail: r.leadEmail,
      status: r.status,
      priority: r.priority,
      reason: r.reason,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt,
      createdAt: r.createdAt,
    })),
    total
  }
}

/**
 * Get approval statistics for dashboard
 */
export async function getApprovalStats(organizationId: string): Promise<{
  pending: number
  approved: number
  rejected: number
  expired: number
  avgResponseTime?: number
}> {
  const [pending, approved, rejected, expired] = await Promise.all([
    prisma.approvalRequest.count({ where: { organizationId, status: 'pending' } }),
    prisma.approvalRequest.count({ where: { organizationId, status: 'approved' } }),
    prisma.approvalRequest.count({ where: { organizationId, status: 'rejected' } }),
    prisma.approvalRequest.count({ where: { organizationId, status: 'expired' } }),
  ])

  // Calculate average response time (for approved/rejected requests)
  const reviewedRequests = await prisma.approvalRequest.findMany({
    where: {
      organizationId,
      status: { in: ['approved', 'rejected'] },
      reviewedAt: { not: null }
    },
    select: {
      createdAt: true,
      reviewedAt: true
    }
  })

  let avgResponseTime: number | undefined
  if (reviewedRequests.length > 0) {
    const totalMs = reviewedRequests.reduce((sum, r) => {
      if (r.reviewedAt) {
        return sum + (r.reviewedAt.getTime() - r.createdAt.getTime())
      }
      return sum
    }, 0)
    avgResponseTime = totalMs / reviewedRequests.length / (1000 * 60) // in minutes
  }

  return { pending, approved, rejected, expired, avgResponseTime }
}

/**
 * Helper: Format action type for display
 */
function formatActionType(actionType: string): string {
  const formats: Record<string, string> = {
    send_email: 'Send Email',
    close_deal: 'Close Deal',
    change_stage: 'Change Stage',
    add_tag: 'Add Tag',
    delete_lead: 'Delete Lead',
    bulk_action: 'Bulk Action',
  }
  return formats[actionType] || actionType
}

/**
 * Execute an approved action
 * This is a placeholder - actual execution logic should be implemented
 * based on the action type
 */
export async function executeApprovedAction(
  actionType: ApprovalActionType,
  actionData: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  try {
    switch (actionType) {
      case 'send_email':
        // TODO: Implement email sending logic
        // This would integrate with the existing email system
        console.log('Executing approved email send:', actionData)
        return { success: true }

      case 'close_deal':
        // TODO: Implement deal closing logic
        console.log('Executing approved deal close:', actionData)
        return { success: true }

      case 'change_stage':
        // TODO: Implement stage change logic
        console.log('Executing approved stage change:', actionData)
        return { success: true }

      case 'add_tag':
        // TODO: Implement tag addition logic
        console.log('Executing approved tag addition:', actionData)
        return { success: true }

      case 'delete_lead':
        // TODO: Implement lead deletion logic
        console.log('Executing approved lead deletion:', actionData)
        return { success: true }

      case 'bulk_action':
        // TODO: Implement bulk action logic
        console.log('Executing approved bulk action:', actionData)
        return { success: true }

      default:
        return { success: false, error: 'Unknown action type' }
    }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }
  }
}