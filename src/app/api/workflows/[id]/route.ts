import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';

// GET /api/workflows/[id] - Get a single workflow
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  const workflow = await prisma.workflow.findFirst({
    where: {
      id,
      organizationId: auth.organizationId,
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
      executions: {
        take: 10,
        orderBy: { startedAt: 'desc' },
        include: {
          lead: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  if (!workflow) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  return NextResponse.json(workflow);
}

// PUT /api/workflows/[id] - Update a workflow
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const { name, description, triggerType, triggerConfig, steps, isActive, leadFilter, leadFilterType } = body;

  // Check if workflow exists and belongs to organization
  const existing = await prisma.workflow.findFirst({
    where: { id, organizationId: auth.organizationId },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  // Update workflow
  const workflow = await prisma.workflow.update({
    where: { id },
    data: {
      name: name ?? existing.name,
      description: description ?? existing.description,
      triggerType: triggerType ?? existing.triggerType,
      triggerConfig: triggerConfig !== undefined ? JSON.stringify(triggerConfig) : existing.triggerConfig,
      isActive: isActive ?? existing.isActive,
      leadFilter: leadFilter !== undefined ? JSON.stringify(leadFilter) : existing.leadFilter,
      leadFilterType: leadFilterType ?? existing.leadFilterType,
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  // If steps provided, replace all steps
  if (steps && Array.isArray(steps)) {
    // Delete existing steps
    await prisma.workflowStep.deleteMany({
      where: { workflowId: id },
    });

    // Create new steps
    await prisma.workflowStep.createMany({
      data: steps.map((step: any, index: number) => ({
        workflowId: id,
        stepOrder: index,
        actionType: step.actionType,
        name: step.name,
        description: step.description,
        actionConfig: JSON.stringify(step.actionConfig || {}),
        conditionType: step.conditionType,
        conditionConfig: step.conditionConfig ? JSON.stringify(step.conditionConfig) : null,
      })),
    });

    // Refetch with new steps
    const updated = await prisma.workflow.findUnique({
      where: { id },
      include: {
        steps: {
          orderBy: { stepOrder: 'asc' },
        },
      },
    });
    return NextResponse.json(updated);
  }

  return NextResponse.json(workflow);
}

// DELETE /api/workflows/[id] - Delete a workflow
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;

  // Check if workflow exists and belongs to organization
  const existing = await prisma.workflow.findFirst({
    where: { id, organizationId: auth.organizationId },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  // Delete workflow (cascade will delete steps and executions)
  await prisma.workflow.delete({
    where: { id },
  });

  return NextResponse.json({ success: true });
}