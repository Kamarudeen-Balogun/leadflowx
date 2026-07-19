import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { executeWorkflow } from '@/lib/workflow-engine';

// ── Webhook Secret ─────────────────────────────────────────────────────────────

// Read the secret at call time (not module load) so it can never bind to a
// public default. When WEBHOOK_SECRET is unset we fail closed — the previous
// `|| 'your-secret-key-change-in-production'` default meant anyone who knew that
// well-known literal could trigger workflows for any org.
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || '';

// ── Helper Functions ──────────────────────────────────────────────────────────

/**
 * Parse webhook payload
 */
function parseWebhookPayload(body: any): any {
  // Handle different webhook formats
  if (typeof body === 'object') {
    return body;
  }
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

// ── Webhook Handler ───────────────────────────────────────────────────────────

/**
 * POST /api/workflows/webhook - Handle external webhook triggers
 * 
 * This endpoint accepts webhooks from external services and triggers workflows.
 * 
 * Request Body:
 * {
 *   "workflowId": "workflow-uuid",
 *   "secret": "your-webhook-secret",
 *   "payload": { ... }  // Data to pass to workflow
 * }
 * 
 * Or for direct workflow trigger:
 * {
 *   "triggerKey": "my-trigger-key",
 *   "secret": "your-webhook-secret",
 *   "payload": { ... }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { workflowId, triggerKey, secret, payload } = body;

    // Verify secret. Fail closed if the server has no secret configured, so an
    // unset env var can't turn into an open, unauthenticated workflow trigger.
    if (!WEBHOOK_SECRET) {
      console.error('[workflows/webhook] WEBHOOK_SECRET is not set — refusing');
      return NextResponse.json(
        { error: 'Webhook is not configured' },
        { status: 503 }
      );
    }
    if (secret !== WEBHOOK_SECRET) {
      return NextResponse.json(
        { error: 'Invalid webhook secret' },
        { status: 401 }
      );
    }

    // Validate required fields
    if (!workflowId && !triggerKey) {
      return NextResponse.json(
        { error: 'workflowId or triggerKey is required' },
        { status: 400 }
      );
    }

    // Find workflow
    let workflow = null;
    if (workflowId) {
      workflow = await prisma.workflow.findUnique({
        where: { id: workflowId },
      });
    } else if (triggerKey) {
      workflow = await prisma.workflow.findFirst({
        where: {
          triggerConfig: {
            path: ['webhookKey'],
            equals: triggerKey,
          },
        },
      });
    }

    if (!workflow) {
      return NextResponse.json(
        { error: 'Workflow not found' },
        { status: 404 }
      );
    }

    if (!workflow.isActive) {
      return NextResponse.json(
        { error: 'Workflow is not active' },
        { status: 400 }
      );
    }

    // Create a temporary lead from webhook payload
    // This allows workflows to work with webhook data
    const webhookData = payload || {};
    
    // Extract lead information from payload
    const leadData: any = {
      name: webhookData.name || webhookData.fullName || webhookData.contactName || 'Webhook Lead',
      email: webhookData.email || webhookData.contactEmail || webhookData.emailAddress || 'unknown@example.com',
      phone: webhookData.phone || webhookData.phoneNumber || webhookData.contactPhone || '',
      company: webhookData.company || webhookData.companyName || '',
      title: webhookData.title || webhookData.jobTitle || '',
      location: webhookData.location || webhookData.address || '',
      source: 'WEBHOOK',
    };

    // Create or find lead
    let lead = await prisma.lead.findFirst({
      where: {
        email: leadData.email,
        organizationId: workflow.organizationId,
      },
    });

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          ...leadData,
          organizationId: workflow.organizationId,
          pipelineStage: 'INBOUND',
        },
      });
    }

    // Trigger workflow for the lead
    const executionId = await executeWorkflow(workflow.id, lead.id);

    // Log webhook trigger
    await prisma.workflowExecutionLog.create({
      data: {
        executionId,
        level: 'info',
        message: `Webhook triggered with payload: ${JSON.stringify(webhookData)}`,
      },
    });

    return NextResponse.json({
      success: true,
      executionId,
      message: 'Workflow triggered successfully',
      leadId: lead.id,
    });
  } catch (err: any) {
    console.error('[Webhook] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to process webhook' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/workflows/webhook - Test webhook endpoint
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const test = searchParams.get('test');

  if (test === 'true') {
    return NextResponse.json({
      success: true,
      message: 'Webhook endpoint is active',
      endpoint: '/api/workflows/webhook',
      method: 'POST',
    });
  }

  return NextResponse.json({
    error: 'Webhook endpoint - use POST to trigger workflows',
  });
}