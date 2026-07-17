/**
 * Approval Requests API
 * 
 * GET  /api/approvals - List pending approval requests
 * POST /api/approvals - Create a new approval request
 */

import { NextRequest, NextResponse } from 'next/server'
import { getAuthContext } from '@/lib/auth'
import {
  getPendingApprovals,
  createApprovalRequest,
  getApprovalStats,
  ApprovalActionType,
  ApprovalPriority,
} from '@/lib/approvals'

// GET /api/approvals - List approval requests
export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const actionType = searchParams.get('actionType') as ApprovalActionType | null
    const priority = searchParams.get('priority') ? parseInt(searchParams.get('priority')!) as ApprovalPriority : undefined
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 20
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : 0
    const includeStats = searchParams.get('stats') === 'true'

    // Get pending approvals
    const { requests, total } = await getPendingApprovals(auth.organizationId, {
      actionType: actionType || undefined,
      priority,
      limit,
      offset,
    })

    // Optionally include stats
    let stats = null
    if (includeStats) {
      stats = await getApprovalStats(auth.organizationId)
    }

    return NextResponse.json({
      requests,
      total,
      stats,
    })
  } catch (error) {
    console.error('[API] Error fetching approvals:', error)
    return NextResponse.json(
      { error: 'Failed to fetch approvals' },
      { status: 500 }
    )
  }
}

// POST /api/approvals - Create approval request
export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      actionType,
      actionData,
      leadId,
      leadName,
      leadEmail,
      priority,
      expiresAt,
      reason,
    } = body

    // Validate required fields
    if (!actionType || !actionData) {
      return NextResponse.json(
        { error: 'Missing required fields: actionType, actionData' },
        { status: 400 }
      )
    }

    // Validate action type
    const validActionTypes: ApprovalActionType[] = [
      'send_email',
      'close_deal',
      'change_stage',
      'add_tag',
      'delete_lead',
      'bulk_action',
    ]
    if (!validActionTypes.includes(actionType)) {
      return NextResponse.json(
        { error: `Invalid action type. Must be one of: ${validActionTypes.join(', ')}` },
        { status: 400 }
      )
    }

    // Create approval request
    const result = await createApprovalRequest({
      actionType,
      actionData,
      leadId,
      leadName,
      leadEmail,
      organizationId: auth.organizationId,
      priority: priority ?? 0,
      requestedBy: auth.userId,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      reason,
    })

    return NextResponse.json({
      success: true,
      id: result.id,
    })
  } catch (error) {
    console.error('[API] Error creating approval request:', error)
    return NextResponse.json(
      { error: 'Failed to create approval request' },
      { status: 500 }
    )
  }
}