import { prisma } from './prisma';
import { signOAuthState } from './oauth-state';

// Twitter OAuth 2.0 uses Client ID and Client Secret (not Consumer Key/Secret)
// These are obtained from the Twitter Developer Portal under your app's "Keys and tokens"
const TWITTER_CLIENT_ID = process.env.TWITTER_CLIENT_ID || process.env.TWITTER_CONSUMER_KEY || '';
const TWITTER_CLIENT_SECRET = process.env.TWITTER_CLIENT_SECRET || '';
const TWITTER_REDIRECT_URI = process.env.TWITTER_REDIRECT_URI || 'http://localhost:3000/api/auth/twitter/callback';

// Scopes requested at OAuth time. NOTE: adding a scope requires every
// already-connected user to reconnect X once before the new permission applies.
//   like.write         → like_twitter workflow action (POST /2/users/me/likes)
//   dm.read / dm.write  → send_twitter_dm action + the "Send Direct Message" tool
// The DM scopes are a prerequisite, not sufficient on their own: X also requires
// a paid API tier + elevated access before DMs actually deliver.
const SCOPES = [
  'tweet.read',
  'tweet.write',
  'users.read',
  'follows.read',
  'follows.write',
  'like.write',
  'dm.read',
  'dm.write',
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

/**
 * Build a useful Error from a failed X/Twitter API response.
 *
 * X responses are inconsistent: success-shaped errors carry JSON with
 * `detail`/`title`/`errors[]`, but many failures — especially 4xx from
 * access-tier limits — return an EMPTY body. Calling `response.json()` on those
 * throws "Unexpected end of JSON input" and hides the real HTTP status, which
 * is exactly why callers were seeing cryptic "Unknown error" and JSON crashes.
 * Read the body as text first, then best-effort parse.
 */
async function twitterApiError(response: Response, action: string): Promise<Error> {
  const status = response.status;
  let detail = '';
  try {
    const body = await response.text();
    if (body) {
      try {
        const parsed = JSON.parse(body);
        detail =
          parsed.detail ||
          parsed.title ||
          parsed.errors?.[0]?.message ||
          parsed.error_description ||
          parsed.error ||
          '';
      } catch {
        detail = body.slice(0, 200);
      }
    }
  } catch {
    /* body already consumed or unreadable — fall back to the status alone */
  }
  // Free X API tiers block reads (search, mentions, DMs) and often answer
  // 401/403 with no body, so spell out the likely cause instead of a bare code.
  if (!detail && (status === 401 || status === 403)) {
    detail = 'your X API plan may not permit this action (the Free tier blocks search, mentions and DMs)';
  } else if (!detail && status === 429) {
    detail = 'X API rate limit reached — try again later';
  }
  return new Error(`${action} failed (HTTP ${status})${detail ? `: ${detail}` : ''}`);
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
    throw await twitterApiError(tokenResponse, 'Token exchange');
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
    throw await twitterApiError(response, 'Token refresh');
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
    throw await twitterApiError(response, 'Get Twitter profile');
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
    throw await twitterApiError(response, 'Get followers');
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
    throw await twitterApiError(response, 'Search tweets');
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
  // Correct mentions endpoint is /2/users/:id/mentions — the old
  // /2/timelines/reverse_chronological path 404'd with an empty body (which then
  // crashed response.json()), and it ignored the account whose mentions we want.
  const url = `https://api.twitter.com/2/users/${userId}/mentions?max_results=${maxResults}&tweet.fields=id,text,author_id,created_at`;
  
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw await twitterApiError(response, 'Get mentions');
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