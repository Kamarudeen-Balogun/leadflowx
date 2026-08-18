import { prisma } from './prisma';
import { encrypt, decrypt } from './encryption';
import { signOAuthState } from './oauth-state';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const DEFAULT_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/auth/gmail/callback';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
].join(' ');

export function getRedirectUri(requestOrigin?: string): string {
  if (requestOrigin) {
    return `${requestOrigin}/api/auth/gmail/callback`;
  }
  return DEFAULT_REDIRECT_URI;
}

// Encode a header value as an RFC 2047 "encoded-word" when it contains any
// non-ASCII character. Email headers are 7-bit ASCII, so a raw UTF-8 subject
// (em-dash, emoji, accented names) would otherwise be delivered as mojibake.
// Pure-ASCII input is returned unchanged.
export function encodeMimeWord(value: string): string {
  // eslint-disable-next-line no-control-regex
  if (/^[\x00-\x7F]*$/.test(value)) return value;
  const base64 = Buffer.from(value, 'utf-8').toString('base64');
  return `=?UTF-8?B?${base64}?=`;
}

export function getGmailAuthUrl(organizationId: string, userId: string, requestOrigin?: string): string {
  const redirectUri = getRedirectUri(requestOrigin);
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    // Signed + session-bound state — never a raw org id (see src/lib/oauth-state.ts).
    state: signOAuthState(organizationId, userId),
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, redirectUri?: string): Promise<{
  access_token: string;
  refresh_token: string;
  expiry_date: number;
  email: string;
}> {
  // Exchange code for tokens
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri || DEFAULT_REDIRECT_URI,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenResponse.ok) {
    const error = await tokenResponse.json();
    throw new Error(`Token exchange failed: ${error.error_description || error.error}`);
  }

  const tokens = await tokenResponse.json();

  // Get user email from Gmail API (since we have Gmail scopes)
  const profileResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!profileResponse.ok) {
    const error = await profileResponse.json();
    throw new Error(`Failed to get Gmail profile: ${error.error?.message || 'Unknown error'}`);
  }

  const profile = await profileResponse.json();

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date || Date.now() + 3600 * 1000,
    email: profile.emailAddress,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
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

export async function processGmailReply(messageData: any, accountId: string): Promise<boolean> {
  // Convert Gmail API message format into the shape the shared listener reads.
  const headers = messageData.payload?.headers || [];
  const headerMap: Record<string, string> = {};
  for (const h of headers) {
    headerMap[h.name.toLowerCase()] = h.value;
  }

  const parsed: any = {
    headers: headerMap,
    // Keep the raw From header; the listener parses the address out of it.
    from: { value: [{ address: headerMap['from'] || '' }] },
    subject: headerMap['subject'] || '',
    text: '',
    html: '',
  };

  // Gmail encodes body parts as base64url.
  if (messageData.payload?.parts) {
    for (const part of messageData.payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        parsed.text = Buffer.from(part.body.data, 'base64url').toString();
      } else if (part.mimeType === 'text/html' && part.body?.data) {
        parsed.html = Buffer.from(part.body.data, 'base64url').toString();
      }
    }
  } else if (messageData.payload?.body?.data) {
    parsed.text = Buffer.from(messageData.payload.body.data, 'base64url').toString();
  }

  const { processIncomingEmail } = await import('./email-listener');
  try {
    return await processIncomingEmail(parsed, accountId);
  } catch (err) {
    console.error('Failed to process reply:', err);
    return false;
  }
}

export async function checkGmailReplies(accountId: string): Promise<{ checked: number; replies: number }> {
  const accessToken = await getValidAccessToken(accountId);

  // Search for unread emails in inbox
  const searchResponse = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread+in:inbox&maxResults=10',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!searchResponse.ok) {
    const error = await searchResponse.json();
    throw new Error(`Gmail API error: ${error.error?.message || 'Unknown error'}`);
  }

  const searchData = await searchResponse.json();
  const messages = searchData.messages || [];

  if (messages.length === 0) {
    return { checked: 0, replies: 0 };
  }

  let replies = 0;

  for (const message of messages) {
    try {
      const messageResponse = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (!messageResponse.ok) continue;

      const messageData = await messageResponse.json();

      // Delegate all matching (message-id / sender fallback) to the shared
      // listener, which is transport-agnostic. We never issue a messages.modify
      // (mark-as-read / label) call here, so any inbox mail that isn't a reply to
      // something WE sent is read but left completely untouched — we don't ingest
      // or alter unrelated correspondence. Matching itself is gated on a
      // SentEmail row (see resolveReplyTarget), so only our own outreach/tests
      // can ever produce a reply record or notification.
      const processed = await processGmailReply(messageData, accountId);
      if (processed) {
        replies++;
      }
    } catch (err) {
      console.error('Failed to process Gmail message:', err);
    }
  }

  return { checked: messages.length, replies };
}

export async function sendViaGmailApi(
  accountId: string,
  to: string,
  subject: string,
  html: string,
  fromEmail: string,
  trackingId?: string,
  leadId?: string,
  rfcMessageId?: string,
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const accessToken = await getValidAccessToken(accountId);

    // Build raw MIME message
    const boundary = 'boundary_' + Date.now().toString(36);
    const headers = [
      `From: ${fromEmail}`,
      `To: ${to}`,
      // Email headers are ASCII-only. A subject with non-ASCII characters
      // (em-dash, emoji, accented names) must be RFC 2047 encoded or it arrives
      // as mojibake (e.g. "—" → "Ã¢Â€Â"). encodeMimeWord is a no-op for pure ASCII.
      `Subject: ${encodeMimeWord(subject)}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ];

    // Set our own Message-ID; Gmail preserves a supplied one. This is the
    // anchor a reply's In-Reply-To/References header points back to.
    if (rfcMessageId) {
      headers.push(`Message-ID: ${rfcMessageId}`);
    }
    if (trackingId) {
      headers.push(`X-LeadFlowX-Tracking: ${trackingId}`);
    }
    if (leadId) {
      headers.push(`X-LeadFlowX-Lead: ${leadId}`);
    }

    const textBody = html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

    const rawMessage = [
      headers.join('\r\n'),
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      '',
      textBody,
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      '',
      html,
      `--${boundary}--`,
    ].join('\r\n');

    // Base64url encode
    const encoded = Buffer.from(rawMessage)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encoded }),
    });

    if (!response.ok) {
      const error = await response.json();
      return { success: false, error: error.error?.message || 'Failed to send via Gmail API' };
    }

    const result = await response.json();
    return { success: true, messageId: result.id };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to send via Gmail API' };
  }
}
