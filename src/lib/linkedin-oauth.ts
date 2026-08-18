import { prisma } from './prisma';
import { encrypt, decrypt } from './encryption';
import { signOAuthState } from './oauth-state';

const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID || '';
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET || '';
const DEFAULT_REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3000/api/auth/linkedin/callback';

const SCOPES = [
  'openid',
  'profile',
  'email',
].join(' ');

export function getRedirectUri(requestOrigin?: string): string {
  if (requestOrigin) {
    return `${requestOrigin}/api/auth/linkedin/callback`;
  }
  return DEFAULT_REDIRECT_URI;
}

export function getLinkedinAuthUrl(organizationId: string, userId: string, requestOrigin?: string): string {
  const redirectUri = getRedirectUri(requestOrigin);
  const params = new URLSearchParams({
    client_id: LINKEDIN_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    // Signed + session-bound state — never a raw org id (see src/lib/oauth-state.ts).
    state: signOAuthState(organizationId, userId),
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, redirectUri?: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expiry_date: number;
  email: string;
  name: string;
  linkedinId: string;
}> {
  // Exchange code for tokens
  const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: LINKEDIN_CLIENT_ID,
      client_secret: LINKEDIN_CLIENT_SECRET,
      redirect_uri: redirectUri || DEFAULT_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenResponse.ok) {
    const error = await tokenResponse.json();
    throw new Error(`Token exchange failed: ${error.error_description || error.error || 'Unknown error'}`);
  }

  const tokens = await tokenResponse.json();

  // Get user profile from LinkedIn API
  const profileResponse = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!profileResponse.ok) {
    const error = await profileResponse.json();
    throw new Error(`Failed to get LinkedIn profile: ${error.error?.message || 'Unknown error'}`);
  }

  const profile = await profileResponse.json();

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : Date.now() + 3600 * 1000,
    email: profile.email,
    name: profile.name || '',
    linkedinId: profile.sub,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: LINKEDIN_CLIENT_ID,
      client_secret: LINKEDIN_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Token refresh failed: ${error.error_description || error.error}`);
  }

  const tokens = await response.json();
  return tokens.access_token;
}

export async function getValidAccessToken(accountId: string): Promise<string> {
  const account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  if (!account || !account.oauthRefreshToken) {
    throw new Error('No OAuth tokens found for this account');
  }

  const refreshToken = decrypt(account.oauthRefreshToken);

  // Check if access token is expired
  if (account.oauthTokenExpiry && account.oauthTokenExpiry.getTime() > Date.now() + 60000) {
    // Token still valid (with 1 minute buffer)
    if (!account.oauthToken) throw new Error('No OAuth access token found');
    return decrypt(account.oauthToken);
  }

  // Refresh the token
  const newAccessToken = await refreshAccessToken(refreshToken);

  // Update the stored token
  await prisma.emailAccount.update({
    where: { id: accountId },
    data: {
      oauthToken: encrypt(newAccessToken),
      oauthTokenExpiry: new Date(Date.now() + 3600 * 1000),
    },
  });

  return newAccessToken;
}