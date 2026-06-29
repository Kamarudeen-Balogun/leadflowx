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

  // Clean up stale user record (if user was deleted from Auth but record remains)
  await adminClient.from('users').delete().eq('email', email);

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
    console.error('Org creation error:', JSON.stringify(orgError));
    return NextResponse.json({ error: `Failed to create organization: ${orgError.message}` }, { status: 500 });
  }

  if (!org || !org.id) {
    console.error('Org created but no ID returned');
    return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 });
  }

  // Create user record (use upsert in case it already exists)
  const { error: userError } = await adminClient
    .from('users')
    .upsert({
      id: userId,
      email,
      name,
      role: 'owner',
      organizationId: org.id,
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    }, { onConflict: 'id' });

  if (userError) {
    console.error('User creation error:', JSON.stringify(userError));
    // Rollback org
    await adminClient.from('organizations').delete().eq('id', org.id);
    return NextResponse.json({ error: `Failed to create user: ${userError.message}` }, { status: 500 });
  }

  // Save profile settings (delete existing first to avoid conflicts)
  const webhookSecret = randomUUID().replace(/-/g, '');
  console.log('[Onboard] Saving webhookSecret:', webhookSecret);
  
  // Delete any existing settings for this org
  await adminClient.from('app_settings').delete().eq('organizationId', org.id);
  
  const settingsToSave = [
    { id: randomUUID(), key: 'name', value: name, organizationId: org.id, updatedAt: now },
    { id: randomUUID(), key: 'email', value: email, organizationId: org.id, updatedAt: now },
    { id: randomUUID(), key: 'company', value: company, organizationId: org.id, updatedAt: now },
    { id: randomUUID(), key: 'role', value: 'owner', organizationId: org.id, updatedAt: now },
    { id: randomUUID(), key: 'webhookSecret', value: webhookSecret, organizationId: org.id, updatedAt: now },
  ];
  const { data: insertedData, error: settingsError } = await adminClient.from('app_settings').insert(settingsToSave).select();

  if (settingsError) {
    console.error('[Onboard] Settings save error:', JSON.stringify(settingsError));
  } else {
    console.log('[Onboard] Settings saved successfully:', insertedData?.length, 'rows');
  }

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
