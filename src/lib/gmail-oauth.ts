import { prisma } from './prisma';
import { encrypt, decrypt } from './encryption';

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

export function getGmailAuthUrl(organizationId: string, requestOrigin?: string): string {
  const redirectUri = getRedirectUri(requestOrigin);
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: organizationId,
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

export async function processGmailReply(messageData: any, trackingId: string, accountId: string): Promise<boolean> {
  // Convert Gmail API message format to what processReply expects
  const headers = messageData.payload?.headers || [];
  const headerMap: Record<string, string> = {};
  for (const h of headers) {
    headerMap[h.name.toLowerCase()] = h.value;
  }

  // Create a parsed object similar to mailparser format
  const parsed = {
    headers: headerMap,
    from: { value: [{ address: headerMap['from'] || '' }] },
    subject: headerMap['subject'] || '',
    text: '',
    html: '',
  };

  // Try to get body content
  if (messageData.payload?.parts) {
    for (const part of messageData.payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        parsed.text = Buffer.from(part.body.data, 'base64').toString();
      } else if (part.mimeType === 'text/html' && part.body?.data) {
        parsed.html = Buffer.from(part.body.data, 'base64').toString();
      }
    }
  } else if (messageData.payload?.body?.data) {
    parsed.text = Buffer.from(messageData.payload.body.data, 'base64').toString();
  }

  const { processReply } = await import('./email-listener');
  try {
    await processReply(parsed, trackingId, accountId);
    return true;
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
      const headers = messageData.payload?.headers || [];

      // Extract tracking ID from headers
      const trackingHeader = headers.find((h: any) => h.name.toLowerCase() === 'x-leadflowx-tracking');
      const inReplyTo = headers.find((h: any) => h.name.toLowerCase() === 'in-reply-to');
      const references = headers.find((h: any) => h.name.toLowerCase() === 'references');

      let trackingId: string | null = null;

      if (trackingHeader) {
        trackingId = trackingHeader.value;
      } else if (inReplyTo) {
        trackingId = `reply:${inReplyTo.value}`;
      } else if (references) {
        const lastRef = references.value.split(/\s+/).pop();
        if (lastRef) trackingId = `reply:${lastRef}`;
      }

      if (trackingId) {
        // Process the reply - only count if actually processed
        const processed = await processGmailReply(messageData, trackingId, accountId);
        if (processed) {
          replies++;
        }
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
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const accessToken = await getValidAccessToken(accountId);

    // Build raw MIME message
    const boundary = 'boundary_' + Date.now().toString(36);
    const headers = [
      `From: ${fromEmail}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ];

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
