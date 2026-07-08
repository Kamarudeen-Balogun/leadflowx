import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';
import { executeWorkflow } from '@/lib/workflow-engine';

// POST /api/workflows/trigger - Manually trigger a workflow for one or more leads
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { workflowId, leadIds, leadId } = body;

  // Support both single leadId and multiple leadIds
  const targetLeadIds = leadIds || (leadId ? [leadId] : []);

  if (!workflowId) {
    return NextResponse.json({ error: 'workflowId is required' }, { status: 400 });
  }

  if (targetLeadIds.length === 0) {
    return NextResponse.json({ error: 'leadId or leadIds is required' }, { status: 400 });
  }

  // Verify workflow belongs to organization
  const workflow = await prisma.workflow.findFirst({
    where: {
      id: workflowId,
      organizationId: auth.organizationId,
    },
  });

  if (!workflow) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  // Verify all leads belong to organization
  const leads = await prisma.lead.findMany({
    where: {
      id: { in: targetLeadIds },
      organizationId: auth.organizationId,
    },
    select: { id: true },
  });

  if (leads.length !== targetLeadIds.length) {
    return NextResponse.json({ error: 'Some leads not found' }, { status: 400 });
  }

  // Trigger workflow for each lead
  const executionIds: string[] = [];
  const errors: { leadId: string; error: string }[] = [];

  for (const leadId of targetLeadIds) {
    try {
      const executionId = await executeWorkflow(workflowId, leadId);
      executionIds.push(executionId);
    } catch (err: any) {
      errors.push({ leadId, error: err.message });
    }
  }

  return NextResponse.json({
    success: errors.length === 0,
    triggered: executionIds.length,
    executionIds,
    errors: errors.length > 0 ? errors : undefined,
  });
}