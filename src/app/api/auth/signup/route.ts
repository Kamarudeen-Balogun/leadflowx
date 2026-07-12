import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, confirmationEmailCode } from '@/lib/email-service';

export async function POST(request: NextRequest) {
  try {
    const { name, company, email, password } = await request.json();

    // Validate required fields
    if (!name || !company || !email || !password) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Invalid email format' }, { status: 400 });
    }

    // Validate password length
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Use service role client for admin operations (bypasses RLS)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[Signup] Missing Supabase configuration');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Check if user already exists
    const { data: existingUsers } = await adminClient.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email?.toLowerCase() === normalizedEmail);
    
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 400 });
    }

    // Create user in Supabase Auth (without email confirmation)
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: false, // Don't send Supabase confirmation email
      user_metadata: {
        name,
        company,
      },
    });

    if (authError) {
      console.error('[Signup] Auth error:', authError.message);
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }

    if (!authData?.user) {
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    const userId = authData.user.id;
    const now = new Date().toISOString();

    // Create organization
    const orgId = randomUUID();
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
      console.error('[Signup] Org creation error:', orgError.message);
      // Clean up auth user
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: `Failed to create organization: ${orgError.message}` }, { status: 500 });
    }

    // Create user record
    const { error: userError } = await adminClient
      .from('users')
      .insert({
        id: userId,
        email: normalizedEmail,
        name,
        role: 'owner',
        organizationId: org.id,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      });

    if (userError) {
      console.error('[Signup] User creation error:', userError.message);
      // Clean up
      await adminClient.from('organizations').delete().eq('id', org.id);
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: `Failed to create user: ${userError.message}` }, { status: 500 });
    }

    // Save profile settings
    const webhookSecret = randomUUID().replace(/-/g, '');
    const settingsToSave = [
      { id: randomUUID(), key: 'name', value: name, organizationId: org.id, updatedAt: now },
      { id: randomUUID(), key: 'email', value: normalizedEmail, organizationId: org.id, updatedAt: now },
      { id: randomUUID(), key: 'company', value: company, organizationId: org.id, updatedAt: now },
      { id: randomUUID(), key: 'role', value: 'owner', organizationId: org.id, updatedAt: now },
      { id: randomUUID(), key: 'webhookSecret', value: webhookSecret, organizationId: org.id, updatedAt: now },
    ];
    
    await adminClient.from('app_settings').insert(settingsToSave);

    // Create verification code and send email via Resend
    const verificationResult = await createVerificationCode(normalizedEmail, 'signup');
    
    if (verificationResult.success && verificationResult.code) {
      const emailContent = confirmationEmailCode(verificationResult.code, name);
      await sendEmail({
        to: normalizedEmail,
        ...emailContent,
      });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Account created. Please verify your email.',
      userId,
    });
  } catch (error) {
    console.error('[Signup] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}