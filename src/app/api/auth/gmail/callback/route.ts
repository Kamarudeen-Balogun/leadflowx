import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { exchangeCodeForTokens, getRedirectUri } from '@/lib/gmail-oauth';
import { encrypt } from '@/lib/encryption';
import { resolveConnectState } from '@/lib/oauth-state';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // Compute redirect URI from the request URL (works for both localhost and ngrok)
  const redirectUri = getRedirectUri(request.nextUrl.origin);

  if (error) {
    return NextResponse.redirect(new URL(`/email-setup?error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL('/email-setup?error=missing_params', request.url));
  }

  // Verify the signed state and bind it to the live session — never trust the
  // echoed org id. This is the org the tokens are allowed to be written to.
  const resolved = await resolveConnectState(state);
  if (!resolved.ok) {
    return NextResponse.redirect(new URL(`/email-setup?error=${encodeURIComponent(resolved.error)}`, request.url));
  }
  const organizationId = resolved.organizationId;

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
          oauthRefreshToken: encrypt(tokens.refresh_token),
          oauthTokenExpiry: new Date(tokens.expiry_date),
          isActive: true,
        },
      });
    } else {
      // Enforce plan email account limit
      const org = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { maxEmailAccounts: true },
      });
      if (org) {
        const accountCount = await prisma.emailAccount.count({
          where: { organizationId },
        });
        if (accountCount >= org.maxEmailAccounts) {
          return NextResponse.redirect(
            new URL('/email-setup?error=Email+account+limit+reached.+Upgrade+your+plan+for+more.', request.url)
          );
        }
      }

      // Create new account
      await prisma.emailAccount.create({
        data: {
          email: tokens.email,
          provider: 'gmail_oauth',
          oauthToken: encrypt(tokens.access_token),
          oauthRefreshToken: encrypt(tokens.refresh_token),
          oauthTokenExpiry: new Date(tokens.expiry_date),
          isActive: true,
          isDefault: false,
          organizationId,
        },
      });
    }

    // Redirect back to the canonical Email page with success
    return NextResponse.redirect(new URL('/email-setup?gmail_connected=true', request.url));
  } catch (err: any) {
    console.error('Gmail OAuth callback error:', err);
    return NextResponse.redirect(
      new URL(`/email-setup?error=${encodeURIComponent(err.message)}`, request.url)
    );
  }
}
