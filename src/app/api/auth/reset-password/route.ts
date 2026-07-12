import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const { email, password, verificationToken } = await request.json();

    // Validate inputs
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    // Validate password strength
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    if (!/[A-Z]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain an uppercase letter' }, { status: 400 });
    }

    if (!/[a-z]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a lowercase letter' }, { status: 400 });
    }

    if (!/[0-9]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a number' }, { status: 400 });
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      return NextResponse.json({ error: 'Password must contain a special character' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Update password in Supabase Auth using service role (no session required)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[Reset Password] Missing Supabase configuration');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // First, check if user exists in Supabase Auth
    const { data: authUsers, error: listError } = await adminClient.auth.admin.listUsers();
    
    if (listError) {
      console.error('[Reset Password] Error listing users:', listError);
      return NextResponse.json({ error: 'Failed to verify user' }, { status: 500 });
    }
    
    const authUser = authUsers.users.find(u => u.email === normalizedEmail);
    
    if (!authUser) {
      // User doesn't exist in Supabase Auth - create them
      console.log('[Reset Password] User not found in Supabase Auth, creating...');
      const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: {
          name: user.name || '',
        },
      });
      
      if (createError) {
        console.error('[Reset Password] Error creating user in Supabase Auth:', createError);
        return NextResponse.json({ error: 'Failed to create user account' }, { status: 500 });
      }
      
      console.log('[Reset Password] User created in Supabase Auth:', newUser.user?.id);
    } else {
      // User exists - update their password
      const { error: updateError } = await adminClient.auth.admin.updateUserById(authUser.id, {
        password,
      });

      if (updateError) {
        console.error('[Reset Password] Supabase error:', updateError);
        return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
      }
    }

    // Invalidate all verification codes for password_reset for this email
    await prisma.verificationCode.updateMany({
      where: {
        email: normalizedEmail,
        type: 'password_reset',
        used: false,
      },
      data: { used: true },
    });

    console.log('[Reset Password] Password updated successfully for:', normalizedEmail);

    return NextResponse.json({ 
      success: true, 
      message: 'Password updated successfully' 
    });
  } catch (error) {
    console.error('[Reset Password] Error:', error);
    return NextResponse.json({ error: 'An unexpected error occurred' }, { status: 500 });
  }
}
