import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';
import { WORKFLOW_TEMPLATES, createWorkflowFromTemplate } from '@/lib/workflow-engine';

// GET /api/workflows - List all workflows
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const includeTemplates = searchParams.get('templates') === 'true';

  const workflows = await prisma.workflow.findMany({
    where: {
      organizationId: auth.organizationId,
      ...(includeTemplates ? {} : { isTemplate: false }),
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
      _count: {
        select: { executions: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  
  // Get workflows with all fields
  const workflowsWithFilters = await prisma.workflow.findMany({
    where: {
      organizationId: auth.organizationId,
      ...(includeTemplates ? {} : { isTemplate: false }),
    },
  });

  // Get templates if requested
  let templates: any[] = [];
  if (includeTemplates) {
    templates = Object.entries(WORKFLOW_TEMPLATES).map(([key, template]) => ({
      id: key,
      name: template.name,
      description: template.description,
      category: template.category,
      stepCount: template.steps.length,
      isTemplate: true,
    }));
  }

  // Combine workflows with filters
  const workflowsWithFiltersMap = new Map(workflowsWithFilters.map((w) => [w.id, w]));
  
  return NextResponse.json({
    workflows: workflows.map((w) => {
      const workflowWithFilters = workflowsWithFiltersMap.get(w.id);
      return {
        ...w,
        executionCount: w._count.executions,
        leadFilter: workflowWithFilters?.leadFilter ? JSON.parse(workflowWithFilters.leadFilter) : null,
        leadFilterType: workflowWithFilters?.leadFilterType,
      };
    }),
    templates,
  });
}

// POST /api/workflows - Create a new workflow
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { name, description, triggerType, triggerConfig, steps, fromTemplate, leadFilter, leadFilterType } = body;

  // Create from template
  if (fromTemplate) {
    try {
      const workflow = await createWorkflowFromTemplate(
        fromTemplate,
        auth.organizationId,
        { name, description }
      );
      return NextResponse.json(workflow, { status: 201 });
    } catch (err: any) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
  }

  // Validate required fields
  if (!name || !triggerType) {
    return NextResponse.json({ error: 'Name and triggerType are required' }, { status: 400 });
  }

  // Create workflow with steps
  const workflow = await prisma.workflow.create({
    data: {
      name,
      description,
      triggerType,
      triggerConfig: triggerConfig ? JSON.stringify(triggerConfig) : null,
      isActive: false,
      leadFilter: leadFilter ? JSON.stringify(leadFilter) : null,
      leadFilterType: leadFilterType || 'any',
      organizationId: auth.organizationId,
      steps: steps
        ? {
            create: steps.map((step: any, index: number) => ({
              stepOrder: index,
              actionType: step.actionType,
              name: step.name,
              description: step.description,
              actionConfig: JSON.stringify(step.actionConfig || {}),
              conditionType: step.conditionType,
              conditionConfig: step.conditionConfig ? JSON.stringify(step.conditionConfig) : null,
            })),
          }
        : {},
    },
    include: {
      steps: {
        orderBy: { stepOrder: 'asc' },
      },
    },
  });

  return NextResponse.json(workflow, { status: 201 });
}
