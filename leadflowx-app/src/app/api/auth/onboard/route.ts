import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { randomUUID } from 'crypto';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { userId, name, company, email } = body;

  if (!userId || !name || !company || !email) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const supabase = await createClient();

  // Use service role key for admin operations (bypasses RLS)
  const adminClient = createServiceClient();

  // Check if user already has an organization
  const { data: existingUser } = await adminClient
    .from('users')
    .select('organizationId')
    .eq('id', userId)
    .single();

  if (existingUser?.organizationId) {
    return NextResponse.json({ success: true, organizationId: existingUser.organizationId, existing: true });
  }

  // Create organization (Supabase client doesn't auto-generate IDs or timestamps like Prisma)
  const orgId = randomUUID();
  const now = new Date().toISOString();
  const { data: org, error: orgError } = await adminClient
    .from('organizations')
    .insert({
      id: orgId,
      name: company,
      plan: 'free',
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      maxLeads: 50,
      maxEmailAccounts: 1,
      maxSubAccounts: 0,
      createdAt: now,
      updatedAt: now,
    })
    .select()
    .single();

  if (orgError) {
    console.error('Org creation error:', orgError);
    return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 });
  }

  if (!org || !org.id) {
    console.error('Org created but no ID returned');
    return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 });
  }

  // Create user record
  const { error: userError } = await adminClient
    .from('users')
    .insert({
      id: userId,
      email,
      name,
      role: 'owner',
      organizationId: org.id,
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

  if (userError) {
    console.error('User creation error:', userError);
    // Rollback org
    await adminClient.from('organizations').delete().eq('id', org.id);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }

  // Save profile settings
  await adminClient.from('app_settings').upsert([
    { key: 'name', value: name, organizationId: org.id, updatedAt: now },
    { key: 'email', value: email, organizationId: org.id, updatedAt: now },
    { key: 'company', value: company, organizationId: org.id, updatedAt: now },
    { key: 'role', value: 'owner', organizationId: org.id, updatedAt: now },
    { key: 'webhookSecret', value: crypto.randomUUID().replace(/-/g, ''), organizationId: org.id, updatedAt: now },
  ], { onConflict: 'key,organizationId' });

  return NextResponse.json({ success: true, organizationId: org.id });
}

// Service role client for admin operations
function createServiceClient() {
  const { createClient } = require('@supabase/supabase-js');
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
