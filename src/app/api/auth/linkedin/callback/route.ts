import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { exchangeCodeForTokens, getRedirectUri } from '@/lib/linkedin-oauth';
import { encrypt } from '@/lib/encryption';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const organizationId = searchParams.get('state');
  const error = searchParams.get('error');

  // Compute redirect URI from the request URL (works for both localhost and ngrok)
  const redirectUri = getRedirectUri(request.nextUrl.origin);

  if (error) {
    return NextResponse.redirect(new URL(`/settings/connected-accounts?linkedin_error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code || !organizationId) {
    return NextResponse.redirect(new URL('/settings/connected-accounts?linkedin_error=missing_params', request.url));
  }

  try {
    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    // Check if social account already exists for this org
    const existing = await prisma.socialAccount.findFirst({
      where: {
        platform: 'linkedin',
        organizationId,
      },
    });

    if (existing) {
      // Update existing social account with OAuth tokens
      await prisma.socialAccount.update({
        where: { id: existing.id },
        data: {
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token || ''),
          tokenExpiry: new Date(tokens.expiry_date),
          platformAccountId: tokens.linkedinId,
          username: tokens.email.split('@')[0],
          displayName: tokens.name,
          isActive: true,
        },
      });
    } else {
      // Create new social account
      await prisma.socialAccount.create({
        data: {
          platform: 'linkedin',
          platformAccountId: tokens.linkedinId,
          username: tokens.email.split('@')[0],
          displayName: tokens.name,
          accessToken: encrypt(tokens.access_token),
          refreshToken: encrypt(tokens.refresh_token || ''),
          tokenExpiry: new Date(tokens.expiry_date),
          isActive: true,
          organizationId,
        },
      });
    }

    // Redirect back to connected accounts with success
    return NextResponse.redirect(new URL('/settings/connected-accounts?linkedin_connected=true', request.url));
  } catch (error: any) {
    console.error('LinkedIn OAuth callback error:', error);
    return NextResponse.redirect(
      new URL(`/settings/connected-accounts?linkedin_error=${encodeURIComponent(error.message)}`, request.url)
    );
  }
}
