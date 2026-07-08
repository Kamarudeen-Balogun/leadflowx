import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';

// GET /api/workflows/executions - List workflow executions
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workflowId = searchParams.get('workflowId');
  const status = searchParams.get('status');
  const limit = parseInt(searchParams.get('limit') || '50');
  const offset = parseInt(searchParams.get('offset') || '0');

  const where: any = {
    workflow: { organizationId: auth.organizationId },
  };

  if (workflowId) {
    where.workflowId = workflowId;
  }

  if (status) {
    where.status = status;
  }

  const [executions, total] = await Promise.all([
    prisma.workflowExecution.findMany({
      where,
      include: {
        workflow: {
          select: { id: true, name: true, triggerType: true },
        },
        lead: {
          select: { id: true, name: true, email: true, company: true },
        },
        stepExecutions: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            stepId: true,
            status: true,
            startedAt: true,
            completedAt: true,
            error: true,
          },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.workflowExecution.count({ where }),
  ]);

  return NextResponse.json({
    executions,
    total,
    hasMore: offset + executions.length < total,
  });
}