import { prisma } from './prisma';
import { signOAuthState } from './oauth-state';

// Twitter OAuth 2.0 uses Client ID and Client Secret (not Consumer Key/Secret)
// These are obtained from the Twitter Developer Portal under your app's "Keys and tokens"
const TWITTER_CLIENT_ID = process.env.TWITTER_CLIENT_ID || process.env.TWITTER_CONSUMER_KEY || '';
const TWITTER_CLIENT_SECRET = process.env.TWITTER_CLIENT_SECRET || '';
const TWITTER_REDIRECT_URI = process.env.TWITTER_REDIRECT_URI || 'http://localhost:3000/api/auth/twitter/callback';

const SCOPES = [
  'tweet.read',
  'tweet.write',
  'users.read',
  'follows.read',
  'follows.write',
  'offline.access',
].join(' ');

export function getRedirectUri(requestOrigin?: string): string {
  if (requestOrigin) {
    return `${requestOrigin}/api/auth/twitter/callback`;
  }
  return TWITTER_REDIRECT_URI;
}

export function getTwitterAuthUrl(organizationId: string, userId: string, requestOrigin?: string): string {
  const redirectUri = getRedirectUri(requestOrigin);
  // Signed + session-bound state — never a raw/opaque org id (see src/lib/oauth-state.ts).
  const state = signOAuthState(organizationId, userId);
  const params = new URLSearchParams({
    client_id: TWITTER_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    state: state,
    code_challenge: 'plain',
    code_challenge_method: 'plain',
  });

  return `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, redirectUri?: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  id_token?: string;
  scope: string;
  token_type: string;
}> {
  const tokenResponse = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${TWITTER_CLIENT_ID}:${TWITTER_CLIENT_SECRET}`).toString('base64')}`,
    },
    body: new URLSearchParams({
      code,
      client_id: TWITTER_CLIENT_ID,
      redirect_uri: redirectUri || TWITTER_REDIRECT_URI,
      grant_type: 'authorization_code',
      code_verifier: 'plain',
    }),
  });

  if (!tokenResponse.ok) {
    const error = await tokenResponse.json();
    throw new Error(`Token exchange failed: ${error.error_description || error.error || 'Unknown error'}`);
  }

  return await tokenResponse.json();
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const response = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${TWITTER_CLIENT_ID}:${TWITTER_CLIENT_SECRET}`).toString('base64')}`,
    },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: TWITTER_CLIENT_ID,
      grant_type: 'refresh_token',
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Token refresh failed: ${error.error_description || error.error}`);
  }

  const data = await response.json();
  return data.access_token;
}

export async function getUserProfile(accessToken: string): Promise<{
  id: string;
  name: string;
  username: string;
  email?: string;
}> {
  const response = await fetch('https://api.twitter.com/2/users/me', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'User-Agent': 'LeadFlowX',
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to get Twitter profile: ${error.errors?.[0]?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  return {
    id: data.data.id,
    name: data.data.name,
    username: data.data.username,
  };
}

export async function getFollowers(accessToken: string, userId: string, maxResults: number = 100): Promise<{ id: string; name: string; username: string; description?: string }[]> {
  const url = `https://api.twitter.com/2/users/${userId}/followers?max_results=${maxResults}&user.fields=name,username,description`;
  
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to get followers: ${error.errors?.[0]?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  return (data.data || []).map((user: any) => ({
    id: user.id,
    name: user.name,
    username: user.username,
    description: user.description,
  }));
}

export async function searchTweets(accessToken: string, query: string, maxResults: number = 10): Promise<{ id: string; text: string; author_id: string; created_at: string }[]> {
  const url = `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=${maxResults}&tweet.fields=id,text,author_id,created_at`;
  
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to search tweets: ${error.errors?.[0]?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  return (data.data || []).map((tweet: any) => ({
    id: tweet.id,
    text: tweet.text,
    author_id: tweet.author_id,
    created_at: tweet.created_at,
  }));
}

export async function getMentions(accessToken: string, userId: string, maxResults: number = 10): Promise<{ id: string; text: string; author_id: string; created_at: string }[]> {
  const url = `https://api.twitter.com/2/timelines/reverse_chronological?tweet.fields=id,text,author_id,created_at&max_results=${maxResults}`;
  
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Failed to get mentions: ${error.errors?.[0]?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  return (data.data || []).map((tweet: any) => ({
    id: tweet.id,
    text: tweet.text,
    author_id: tweet.author_id,
    created_at: tweet.created_at,
  }));
}

export async function followUser(accessToken: string, targetUserId: string): Promise<boolean> {
  const response = await fetch(`https://api.twitter.com/2/users/${targetUserId}/follow`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ target_user_id: targetUserId }),
  });

  return response.ok;
}

export async function likeTweet(accessToken: string, tweetId: string): Promise<boolean> {
  const response = await fetch(`https://api.twitter.com/2/users/me/likes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tweet_id: tweetId }),
  });

  return response.ok;
}

export async function postTweet(accessToken: string, text: string): Promise<{ id: string; text: string } | null> {
  const response = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  return data.data;
}