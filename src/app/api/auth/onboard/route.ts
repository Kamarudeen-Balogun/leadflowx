import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export async function POST(request: NextRequest) {
  const body = await request.json();
  // NOTE: userId/email are DERIVED FROM THE VERIFIED TOKEN below, never trusted
  // from the body. name/company are the caller's own profile fields.
  const { name, company, accessToken } = body;

  if (!name || !company || !accessToken || typeof accessToken !== 'string') {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Use service role client for admin operations (bypasses RLS)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[Onboard] Missing Supabase configuration');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // SECURITY: this route runs as service-role (bypasses RLS) and both creates an
  // org+owner AND deletes a users row by email — so it MUST NOT trust a
  // client-supplied identity. Verify the Supabase access token server-side and
  // derive userId/email from the *verified* token only. (Mirrors set-session.)
  // Without this, an anonymous caller could delete ANY account by email and forge
  // an org they own. The OAuth callback already holds this token.
  const { data: authData, error: authErr } = await adminClient.auth.getUser(accessToken);
  if (authErr || !authData?.user?.email) {
    return NextResponse.json({ error: 'Invalid or expired access token' }, { status: 401 });
  }
  const userId = authData.user.id;
  const email = authData.user.email;

  // Check if user already has an organization
  const { data: existingUser } = await adminClient
    .from('users')
    .select('organizationId')
    .eq('id', userId)
    .single();

  if (existingUser?.organizationId) {
    return NextResponse.json({ success: true, organizationId: existingUser.organizationId, existing: true });
  }

  // Clean up a stale record for THIS verified user's own email (an orphan left if
  // their auth user was removed but the app row survived). Scoped to the
  // authenticated email — never an arbitrary victim's.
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
      trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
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
  }

  return NextResponse.json({ success: true, organizationId: org.id });
}
