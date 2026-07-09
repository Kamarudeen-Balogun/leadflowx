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
    return NextResponse.redirect(new URL(`/settings?linkedin_error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code || !organizationId) {
    return NextResponse.redirect(new URL('/settings?linkedin_error=missing_params', request.url));
  }

  try {
    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    // Check if account already exists for this org
    const existing = await prisma.emailAccount.findFirst({
      where: {
        email: tokens.email,
        organizationId,
      },
    });

    if (existing) {
      // Update existing account with OAuth tokens (keep existing provider and SMTP credentials)
      await prisma.emailAccount.update({
        where: { id: existing.id },
        data: {
          oauthToken: encrypt(tokens.access_token),
          oauthRefreshToken: encrypt(tokens.refresh_token || ''),
          oauthTokenExpiry: new Date(tokens.expiry_date),
          isActive: true,
        },
      });
    } else {
      // Create new account
      await prisma.emailAccount.create({
        data: {
          email: tokens.email,
          provider: 'linkedin_oauth',
          oauthToken: encrypt(tokens.access_token),
          oauthRefreshToken: encrypt(tokens.refresh_token || ''),
          oauthTokenExpiry: new Date(tokens.expiry_date),
          isActive: true,
          isDefault: false,
          organizationId,
          displayName: tokens.name,
        },
      });
    }

    // Redirect back to settings with success
    return NextResponse.redirect(new URL('/settings?linkedin_connected=true', request.url));
  } catch (err: any) {
    console.error('LinkedIn OAuth callback error:', err);
    return NextResponse.redirect(
      new URL(`/settings?linkedin_error=${encodeURIComponent(err.message)}`, request.url)
    );
  }
}