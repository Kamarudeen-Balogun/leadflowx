import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const redirectTo = searchParams.get('redirectTo') || '/dashboard';
    const mode = searchParams.get('mode') || 'signin'; // 'signin' or 'signup'
    
    // Get the origin for the redirect URI
    const origin = request.headers.get('origin') || request.nextUrl.origin;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;
    
    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    
    // Get the OAuth URL from Supabase
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${appUrl}/api/auth/google/callback?redirectTo=${encodeURIComponent(redirectTo)}`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      console.error('[Google Sign-In] Error getting OAuth URL:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!data?.url) {
      return NextResponse.json({ error: 'Failed to get auth URL' }, { status: 500 });
    }

    return NextResponse.json({ authUrl: data.url });
  } catch (error: any) {
    console.error('[Google Sign-In] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to initiate Google Sign-In' }, { status: 500 });
  }
}