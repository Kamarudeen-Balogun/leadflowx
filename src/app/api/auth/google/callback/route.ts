import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const redirectTo = searchParams.get('redirectTo') || '/dashboard';
    
    if (!code) {
      const error = searchParams.get('error');
      const errorDescription = searchParams.get('error_description');
      console.error('[Google Callback] No code received:', error, errorDescription);
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent(errorDescription || 'Authentication failed')}`, request.url)
      );
    }

    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    
    // Exchange code for session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (error) {
      console.error('[Google Callback] Error exchanging code:', error);
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent(error.message)}`, request.url)
      );
    }

    if (!data?.user) {
      console.error('[Google Callback] No user data received');
      return NextResponse.redirect(
        new URL('/login?error=Authentication failed', request.url)
      );
    }

    const user = data.user;
    const email = user.email!;
    const name = user.user_metadata?.full_name || user.user_metadata?.name || email.split('@')[0];

    // Check if user exists in our database
    let dbUser = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    // If user doesn't exist, create them (auto-onboard from Google Sign-In)
    if (!dbUser) {
      // Create organization first
      const org = await prisma.organization.create({
        data: {
          name: user.user_metadata?.company || `${name}'s Organization`,
          plan: 'free',
          trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7-day trial
        },
      });

      // Create user
      dbUser = await prisma.user.create({
        data: {
          id: user.id,
          email,
          name,
          role: 'owner',
          emailVerified: true, // Google accounts are already verified
          organizationId: org.id,
        },
        include: { organization: true },
      });

      console.log('[Google Callback] Created new user:', dbUser.id);
    } else {
      // Update email verification status if not already verified
      if (!dbUser.emailVerified) {
        await prisma.user.update({
          where: { id: dbUser.id },
          data: { emailVerified: true },
        });
      }
    }

    // Set session cookie via server endpoint
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    
    await fetch(`${appUrl}/api/auth/set-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        userId: user.id, 
        email,
        accessToken: data.session?.access_token,
        refreshToken: data.session?.refresh_token,
      }),
    });

    // Redirect to onboarding if not completed, otherwise intended page
    const finalRedirect = dbUser.organization && !dbUser.organization.onboardingCompleted
      ? '/onboarding'
      : redirectTo;
    return NextResponse.redirect(new URL(finalRedirect, appUrl));
  } catch (error: any) {
    console.error('[Google Callback] Error:', error);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent('Authentication failed')}`, appUrl)
    );
  }
}