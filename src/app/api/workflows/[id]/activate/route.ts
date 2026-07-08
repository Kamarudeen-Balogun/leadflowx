import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';

// POST /api/workflows/[id]/activate - Activate or deactivate a workflow
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { active = true } = body;

  // Check if workflow exists and belongs to organization
  const existing = await prisma.workflow.findFirst({
    where: { id, organizationId: auth.organizationId },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
  }

  // Update workflow active status
  const workflow = await prisma.workflow.update({
    where: { id },
    data: { isActive: active },
  });

  return NextResponse.json({
    success: true,
    isActive: workflow.isActive,
    message: active ? 'Workflow activated' : 'Workflow deactivated',
  });
}