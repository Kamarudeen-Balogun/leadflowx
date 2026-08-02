import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, confirmationEmailCode } from '@/lib/email-service';
import { prisma } from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';

export async function POST(request: NextRequest) {
  try {
    const { name, company, email, password, invite: inviteToken } = await request.json();

    // Validate required fields. When joining via invite the org already exists,
    // so `company` is optional in that case (we derive it from the invite).
    if (!name || !email || !password || (!company && !inviteToken)) {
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

    // If an invite token was supplied, resolve it up-front. A valid, pending,
    // non-expired invite whose email matches means this user joins the
    // inviter's existing org (with the invite's role) instead of creating a
    // brand-new org as owner.
    let resolvedInvite: {
      id: string;
      organizationId: string;
      role: string;
      invitedBy: string;
    } | null = null;
    if (inviteToken) {
      const invite = await prisma.teamInvite.findUnique({ where: { token: inviteToken } });
      if (
        invite &&
        invite.status === 'pending' &&
        invite.expiresAt > new Date() &&
        invite.email.toLowerCase() === normalizedEmail
      ) {
        resolvedInvite = {
          id: invite.id,
          organizationId: invite.organizationId,
          role: invite.role,
          invitedBy: invite.invitedBy,
        };
      }
      // An invalid/expired/mismatched invite is ignored silently: the user
      // still gets a normal account (created below). We don't hard-fail here
      // because the signup form is also the generic account-creation path.
    }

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
      console.error('[Signup] Auth error occurred');
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }

    if (!authData?.user) {
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    const userId = authData.user.id;
    const now = new Date().toISOString();

    // Determine the org + role this user lands in.
    let orgId: string;
    let userRole: string;
    let orgName: string;

    if (resolvedInvite) {
      // Join the inviter's existing org — do NOT create a new one.
      orgId = resolvedInvite.organizationId;
      userRole = resolvedInvite.role;
      const existingOrg = await adminClient
        .from('organizations')
        .select('name')
        .eq('id', orgId)
        .single();
      orgName = existingOrg.data?.name || company || '';
    } else {
      // Standard path: create a fresh organization owned by this user.
      orgId = randomUUID();
      userRole = 'owner';
      orgName = company;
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

      if (orgError || !org) {
        console.error('[Signup] Org creation error occurred');
        // Clean up auth user
        await adminClient.auth.admin.deleteUser(userId);
        return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 });
      }
    }

    // Create user record
    const { error: userError } = await adminClient
      .from('users')
      .insert({
        id: userId,
        email: normalizedEmail,
        name,
        role: userRole,
        organizationId: orgId,
        activeOrganizationId: orgId,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      });

    if (userError) {
      // Surface the real Postgres/PostgREST error. A generic swallowed message
      // here has masked root causes before (missing service_role grant after a
      // table recreation, stale schema cache, RLS). Log the structured detail so
      // production logs show WHY, without leaking it to the client response.
      console.error('[Signup] User creation error:', {
        message: userError.message,
        code: userError.code,
        details: userError.details,
        hint: userError.hint,
      });
      // Clean up. Only delete the org if WE created it in this request — never
      // delete the inviter's existing org when joining via invite.
      if (!resolvedInvite) {
        await adminClient.from('organizations').delete().eq('id', orgId);
      }
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    // Multi-workspace: every user has a membership row that getAuthContext
    // resolves the active org from. Mirror the user's org + role here.
    const { error: membershipError } = await adminClient
      .from('org_memberships')
      .insert({
        id: randomUUID(),
        userId,
        organizationId: orgId,
        role: userRole,
        createdAt: now,
      });

    if (membershipError) {
      console.error('[Signup] Membership creation error:', {
        message: membershipError.message,
        code: membershipError.code,
        details: membershipError.details,
        hint: membershipError.hint,
      });
      // Roll back the user (and our own org) so auth doesn't resolve to a
      // membership-less account.
      await adminClient.from('users').delete().eq('id', userId);
      if (!resolvedInvite) {
        await adminClient.from('organizations').delete().eq('id', orgId);
      }
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: 'Failed to create membership' }, { status: 500 });
    }

    // Save profile settings. For invited members we do NOT overwrite the org's
    // company/name settings (that belongs to the org owner); we only record the
    // user's own profile fields when creating a brand-new org.
    if (!resolvedInvite) {
      const webhookSecret = randomUUID().replace(/-/g, '');
      const settingsToSave = [
        { id: randomUUID(), key: 'name', value: name, organizationId: orgId, updatedAt: now },
        { id: randomUUID(), key: 'email', value: normalizedEmail, organizationId: orgId, updatedAt: now },
        { id: randomUUID(), key: 'company', value: orgName, organizationId: orgId, updatedAt: now },
        { id: randomUUID(), key: 'role', value: 'owner', organizationId: orgId, updatedAt: now },
        { id: randomUUID(), key: 'webhookSecret', value: webhookSecret, organizationId: orgId, updatedAt: now },
      ];

      await adminClient.from('app_settings').insert(settingsToSave);
    }

    // If this signup consumed a valid invite, mark it accepted and notify the org.
    if (resolvedInvite) {
      try {
        await prisma.teamInvite.update({
          where: { id: resolvedInvite.id },
          data: { status: 'accepted', acceptedAt: new Date() },
        });
        await createNotification({
          organizationId: resolvedInvite.organizationId,
          type: 'team',
          title: 'Invite accepted',
          message: `${name} (${normalizedEmail}) joined your team as ${userRole}.`,
        });
      } catch (e) {
        console.error('[Signup] Failed to finalize invite acceptance:', e);
        // Non-fatal: the user account + membership already exist.
      }
    }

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