/**
 * Individual Approval Request API
 * 
 * GET    /api/approvals/[id] - Get approval request details
 * PUT    /api/approvals/[id] - Approve or reject the request
 * DELETE /api/approvals/[id] - Cancel/delete the request
 */

import { NextRequest, NextResponse } from 'next/server'
import { getAuthContext } from '@/lib/auth'
import {
  getApprovalRequest,
  approveRequest,
  rejectRequest,
  executeApprovedAction,
} from '@/lib/approvals'
import { prisma } from '@/lib/prisma'

// GET /api/approvals/[id] - Get approval request details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const approvalRequest = await getApprovalRequest(id)
    if (!approvalRequest) {
      return NextResponse.json({ error: 'Approval request not found' }, { status: 404 })
    }

    // Verify organization access
    if (approvalRequest.organizationId !== auth.organizationId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Parse action data for easier consumption
    const actionData = JSON.parse(approvalRequest.actionData)

    return NextResponse.json({
      ...approvalRequest,
      actionData,
    })
  } catch (error) {
    console.error('[API] Error fetching approval request:', error)
    return NextResponse.json(
      { error: 'Failed to fetch approval request' },
      { status: 500 }
    )
  }
}

// PUT /api/approvals/[id] - Approve or reject the request
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // SEC-A09: approving/rejecting executes the gated action (e.g. sending an
    // email), so it is an authority/oversight action — restrict it to
    // owner/admin. Previously any member or read-only viewer could self-approve
    // a pending request, defeating the point of requiring approval (the
    // approval requirement itself is owner/admin-configured — see SEC-A02).
    if (auth.userRole !== 'owner' && auth.userRole !== 'admin') {
      return NextResponse.json({ error: 'Forbidden — owner or admin only' }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const { action, reason, execute = true } = body

    // Validate action
    if (!action || !['approve', 'reject'].includes(action)) {
      return NextResponse.json(
        { error: 'Invalid action. Must be "approve" or "reject"' },
        { status: 400 }
      )
    }

    // Get the approval request
    const approvalRequest = await getApprovalRequest(id)
    if (!approvalRequest) {
      return NextResponse.json({ error: 'Approval request not found' }, { status: 404 })
    }

    // Verify organization access
    if (approvalRequest.organizationId !== auth.organizationId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Verify request is still pending
    if (approvalRequest.status !== 'pending') {
      return NextResponse.json(
        { error: `Request already ${approvalRequest.status}` },
        { status: 400 }
      )
    }

    let result
    if (action === 'approve') {
      // Approve the request
      result = await approveRequest(id, auth.userId, reason)

      // Execute the action if requested
      if (execute) {
        const executionResult = await executeApprovedAction(
          approvalRequest.actionType as any,
          result.actionData!
        )

        if (!executionResult.success) {
          console.error('[API] Failed to execute approved action:', executionResult.error)
          // Still return success for approval, but note execution failure
          return NextResponse.json({
            success: true,
            approved: true,
            executed: false,
            executionError: executionResult.error,
          })
        }
      }

      return NextResponse.json({
        success: true,
        approved: true,
        executed: execute,
      })
    } else {
      // Reject the request
      await rejectRequest(id, auth.userId, reason)

      return NextResponse.json({
        success: true,
        rejected: true,
      })
    }
  } catch (error) {
    console.error('[API] Error processing approval:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to process approval' },
      { status: 500 }
    )
  }
}

// DELETE /api/approvals/[id] - Cancel/delete the request
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    // Get the approval request
    const approvalRequest = await getApprovalRequest(id)
    if (!approvalRequest) {
      return NextResponse.json({ error: 'Approval request not found' }, { status: 404 })
    }

    // Verify organization access
    if (approvalRequest.organizationId !== auth.organizationId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Only allow deletion of pending requests
    if (approvalRequest.status !== 'pending') {
      return NextResponse.json(
        { error: 'Can only cancel pending requests' },
        { status: 400 }
      )
    }

    // Delete the request
    await prisma.approvalRequest.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      deleted: true,
    })
  } catch (error) {
    console.error('[API] Error deleting approval request:', error)
    return NextResponse.json(
      { error: 'Failed to delete approval request' },
      { status: 500 }
    )
  }
}