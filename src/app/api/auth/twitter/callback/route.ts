import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exchangeCodeForTokens, getRedirectUri } from "@/lib/twitter-oauth";
import { encrypt } from "@/lib/encryption";
import { resolveConnectState } from "@/lib/oauth-state";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  // Handle OAuth error
  if (error) {
    const redirectUrl = new URL("/connected-accounts", request.url);
    redirectUrl.searchParams.set("twitter_error", error);
    return NextResponse.redirect(redirectUrl);
  }

  if (!code) {
    const redirectUrl = new URL("/connected-accounts", request.url);
    redirectUrl.searchParams.set("twitter_error", "No code received");
    return NextResponse.redirect(redirectUrl);
  }

  // Verify the signed state and bind it to the live session — never trust the
  // echoed value. (The old code accepted an unsigned base64 `atob(state)`
  // fallback, which defeated the point of signing it.)
  const resolved = await resolveConnectState(state);
  if (!resolved.ok) {
    const redirectUrl = new URL("/connected-accounts", request.url);
    redirectUrl.searchParams.set("twitter_error", resolved.error);
    return NextResponse.redirect(redirectUrl);
  }
  const organizationId = resolved.organizationId;

  // Get request origin for redirect URI
  const requestOrigin = request.headers.get("origin") || request.nextUrl.origin;
  const redirectUri = getRedirectUri(requestOrigin);

  try {
    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    // Get user profile
    const profile = await fetch("https://api.twitter.com/2/users/me", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    }).then(res => res.json());

    // Check if social account already exists for this org
    const existing = await prisma.socialAccount.findFirst({
      where: {
        platform: 'twitter',
        organizationId,
      },
    });

    if (existing) {
      // Update existing social account with OAuth tokens
      await prisma.socialAccount.update({
        where: { id: existing.id },
        data: {
          accessToken: encrypt(tokens.access_token),
          refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
          tokenExpiry: new Date(Date.now() + tokens.expires_in * 1000),
          platformAccountId: profile.data.id,
          username: profile.data.username,
          displayName: profile.data.name,
          isActive: true,
        },
      });
    } else {
      // Create new social account
      await prisma.socialAccount.create({
        data: {
          platform: 'twitter',
          platformAccountId: profile.data.id,
          username: profile.data.username,
          displayName: profile.data.name,
          accessToken: encrypt(tokens.access_token),
          refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
          tokenExpiry: new Date(Date.now() + tokens.expires_in * 1000),
          isActive: true,
          organizationId,
        },
      });
    }

    // Redirect back to connected accounts with success
    const redirectUrl = new URL("/connected-accounts", request.url);
    redirectUrl.searchParams.set("twitter_connected", "true");
    return NextResponse.redirect(redirectUrl);
  } catch (err: any) {
    console.error("Twitter OAuth callback error:", err);
    const redirectUrl = new URL("/connected-accounts", request.url);
    redirectUrl.searchParams.set("twitter_error", err.message || "Unknown error");
    return NextResponse.redirect(redirectUrl);
  }
}
