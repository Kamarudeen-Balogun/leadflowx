import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ingestLead } from '@/lib/lead-ingest';

// POST /api/webhook/[token]
// Per-user webhook URL for lead ingestion
// Users share their unique URL: https://app.com/api/webhook/abc123def456
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  // Look up organization by webhook secret
  const setting = await prisma.appSettings.findFirst({
    where: { key: 'webhookSecret', value: token },
  });

  if (!setting) {
    return NextResponse.json({ error: 'Invalid webhook URL' }, { status: 404 });
  }

  const organizationId = setting.organizationId;
  if (!organizationId) {
    return NextResponse.json({ error: 'Invalid webhook configuration' }, { status: 500 });
  }

  const rawBody = await request.json();

  // ── Delegate to the canonical ingestion pipeline ──────────────────────────
  // Org is pinned from the token; dedup is scoped to it.
  const result = await ingestLead(rawBody, {
    organizationId,
    defaultSource: 'WEBHOOK',
    requireName: false,
    newLeadNotificationType: 'new_lead',
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.httpStatus });
  }

  if (result.status === 'duplicate_rejected') {
    return NextResponse.json({ status: 'duplicate_rejected', matchedLeadId: result.matchedLeadId });
  }

  if (result.status === 'merged') {
    return NextResponse.json({ status: 'merged', leadId: result.leadId, updatedFields: result.updatedFields });
  }

  return NextResponse.json({ status: 'created', leadId: result.leadId, source: result.source }, { status: 201 });
}
