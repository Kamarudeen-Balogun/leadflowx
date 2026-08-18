import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { createVerificationCode } from '@/lib/verification';
import { sendEmail, confirmationEmailCode } from '@/lib/email-service';
import { checkRateLimitDistributed, getClientIp } from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';
import { createNotification } from '@/lib/notifications';

export async function POST(request: NextRequest) {
  try {
    // Per-IP throttle — signup runs a full auth-user listing + creates auth/org/
    // membership rows and emails a code. Bound account-creation spam and the
    // backend load it drives; generous enough for retries and shared NATs.
    const ip = getClientIp(request);
    const rl = await checkRateLimitDistributed(`signup:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again shortly.' },
        { status: 429 },
      );
    }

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

    // Also look for an ORPHANED app row: a public.users record with NO auth.users
    // partner (we just confirmed none exists above). This happens if a past signup
    // half-completed, or an auth user was removed while the app row survived. Such
    // an account can never be logged into, so the old existence check (auth-only)
    // let signup proceed straight into a duplicate-key crash on users.email. Here
    // we detect it and reclaim the email so the retry succeeds cleanly.
    {
      const { data: orphan } = await adminClient
        .from('users')
        .select('id, organizationId')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (orphan) {
        console.warn('[Signup] Reclaiming orphaned account (app row with no auth user):', normalizedEmail);
        // Deleting the user row frees the users.email unique constraint and
        // cascades its memberships/chat/marketing rows.
        const { error: reclaimErr } = await adminClient.from('users').delete().eq('id', orphan.id);
        if (reclaimErr) {
          console.error('[Signup] Orphan reclaim failed (users delete):', {
            message: reclaimErr.message, code: reclaimErr.code, details: reclaimErr.details,
          });
          return NextResponse.json(
            { error: 'This email is linked to an account that needs a manual reset. Please contact support.' },
            { status: 409 }
          );
        }
        // Best-effort: if that personal org is now userless, remove it and its
        // leads too (leads are ON DELETE RESTRICT, so clear them before the org).
        if (orphan.organizationId) {
          const { data: remaining } = await adminClient
            .from('users').select('id').eq('organizationId', orphan.organizationId);
          if (!remaining || remaining.length === 0) {
            await adminClient.from('leads').delete().eq('organizationId', orphan.organizationId);
            const { error: orgErr } = await adminClient
              .from('organizations').delete().eq('id', orphan.organizationId);
            if (orgErr) console.warn('[Signup] Orphan org cleanup left residue (non-fatal):', orgErr.message);
          }
        }
      }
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

    // Every user gets their own personal (home) workspace — even when joining via
    // an invite. The invite sets their *active* org to the inviter's team so they
    // land there post-onboarding. personalOrgId is the home org; activeOrgId is
    // where they land post-onboarding.
    const personalOrgId = randomUUID();
    let userRole: string;
    let activeOrgId: string;
    let orgName: string;

    if (resolvedInvite) {
      // Create a personal workspace + join the inviter's org.
      activeOrgId = resolvedInvite.organizationId;
      userRole = resolvedInvite.role;
      const existingOrg = await adminClient
        .from('organizations')
        .select('name')
        .eq('id', activeOrgId)
        .single();
      orgName = existingOrg.data?.name || company || '';
    } else {
      // Standard path: personal workspace is the active workspace.
      activeOrgId = personalOrgId;
      userRole = 'owner';
      orgName = company;
    }

    // Always create a personal (home) workspace.
    const { data: org, error: orgError } = await adminClient
      .from('organizations')
      .insert({
        id: personalOrgId,
        name: resolvedInvite ? (company || 'My Workspace') : company,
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
      // Clean up auth user (checked — a silent failure here strands an auth user).
      const { error: cleanupErr } = await adminClient.auth.admin.deleteUser(userId);
      if (cleanupErr) console.error('[Signup] Cleanup failed to remove auth user after org error:', cleanupErr.message);
      return NextResponse.json({ error: 'Failed to create organization' }, { status: 500 });
    }

    // Create user record. Home org is always their personal workspace; the active
    // org is the inviter's team when joining via invite, else the personal org.
    const { error: userError } = await adminClient
      .from('users')
      .insert({
        id: userId,
        email: normalizedEmail,
        name,
        role: resolvedInvite ? 'owner' : userRole, // role on User = their role in their HOME org
        organizationId: personalOrgId,
        activeOrganizationId: activeOrgId,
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
      // Clean up. Always delete the personal org we just created; never touch the
      // inviter's existing org. Checked so a failed rollback is visible in logs.
      const { error: orgDelErr } = await adminClient.from('organizations').delete().eq('id', personalOrgId);
      if (orgDelErr) console.error('[Signup] Rollback failed to delete org after user error:', orgDelErr.message);
      const { error: authDelErr } = await adminClient.auth.admin.deleteUser(userId);
      if (authDelErr) console.error('[Signup] Rollback failed to delete auth user after user error:', authDelErr.message);
      return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
    }

    // Multi-workspace memberships:
    //  • always: owner of their personal workspace
    //  • when invited: member of the inviter's org with the invited role
    const membershipRows = [
      {
        id: randomUUID(),
        userId,
        organizationId: personalOrgId,
        role: 'owner',
        createdAt: now,
      },
      ...(resolvedInvite
        ? [
            {
              id: randomUUID(),
              userId,
              organizationId: resolvedInvite.organizationId,
              role: resolvedInvite.role,
              createdAt: now,
            },
          ]
        : []),
    ];
    const { error: membershipError } = await adminClient
      .from('org_memberships')
      .insert(membershipRows);

    if (membershipError) {
      console.error('[Signup] Membership creation error:', {
        message: membershipError.message,
        code: membershipError.code,
        details: membershipError.details,
        hint: membershipError.hint,
      });
      // Roll back the user (and our personal org) so auth doesn't resolve to a
      // membership-less account. These deletes are CHECKED: an unchecked failure
      // here is exactly what strands a public.users row with no auth partner (the
      // orphan that dead-ends future signups). Delete the user LAST-but-verified,
      // and if it fails, remove the auth user anyway so at least the pair is
      // consistent (no auth row → the orphan-reclaim path above can recover it).
      const { error: userDelErr } = await adminClient.from('users').delete().eq('id', userId);
      if (userDelErr) console.error('[Signup] Rollback failed to delete user after membership error:', userDelErr.message);
      const { error: orgDelErr } = await adminClient.from('organizations').delete().eq('id', personalOrgId);
      if (orgDelErr) console.error('[Signup] Rollback failed to delete org after membership error:', orgDelErr.message);
      const { error: authDelErr } = await adminClient.auth.admin.deleteUser(userId);
      if (authDelErr) console.error('[Signup] Rollback failed to delete auth user after membership error:', authDelErr.message);
      return NextResponse.json({ error: 'Failed to create membership' }, { status: 500 });
    }

    // Save profile settings on the PERSONAL workspace (the user's own org). We
    // never write to the inviter's org settings — that belongs to its owner.
    {
      const webhookSecret = randomUUID().replace(/-/g, '');
      const settingsToSave = [
        { id: randomUUID(), key: 'name', value: name, organizationId: personalOrgId, updatedAt: now },
        { id: randomUUID(), key: 'email', value: normalizedEmail, organizationId: personalOrgId, updatedAt: now },
        { id: randomUUID(), key: 'company', value: resolvedInvite ? (company || 'My Workspace') : orgName, organizationId: personalOrgId, updatedAt: now },
        { id: randomUUID(), key: 'role', value: 'owner', organizationId: personalOrgId, updatedAt: now },
        { id: randomUUID(), key: 'webhookSecret', value: webhookSecret, organizationId: personalOrgId, updatedAt: now },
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

    // Create verification code and send email via Resend. We track whether the
    // email actually went out: a swallowed send failure (e.g. unverified sender
    // domain) previously left the user with an account but no code and no signal.
    let emailSent = false;
    const verificationResult = await createVerificationCode(normalizedEmail, 'signup');

    if (verificationResult.success && verificationResult.code) {
      const emailContent = confirmationEmailCode(verificationResult.code, name);
      const sendResult = await sendEmail({
        to: normalizedEmail,
        ...emailContent,
      });
      emailSent = !!sendResult?.success;
      if (!emailSent) {
        console.error('[Signup] Verification email failed to send (account created). Check Resend domain/config for:', normalizedEmail);
      }
    } else {
      console.error('[Signup] Failed to create verification code for:', normalizedEmail);
    }

    return NextResponse.json({
      success: true,
      message: emailSent
        ? 'Account created. Please verify your email.'
        : 'Account created, but we could not send the verification code. Use "Resend code" on the next screen.',
      emailSent,
      userId,
    });
  } catch (error) {
    console.error('[Signup] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}