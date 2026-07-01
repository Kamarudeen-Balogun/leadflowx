export const runtime = 'nodejs';

import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { prisma } from './prisma';
import { decrypt } from './encryption';
import { callAI } from './ai-agent';
import { createNotification } from './notifications';

interface EmailAccount {
  id: string;
  email: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpPass: string | null;
  imapHost: string | null;
  imapPort: number | null;
  imapUser: string | null;
  imapPass: string | null;
}

export async function checkEmailReplies(): Promise<{ checked: number; replies: number }> {
  const accounts = await prisma.emailAccount.findMany({
    where: { isActive: true },
  });

  let totalChecked = 0;
  let totalReplies = 0;

  // Add overall timeout to prevent serverless function timeout
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Email check timed out after 30 seconds')), 30000);
  });

  try {
    await Promise.race([
      (async () => {
        for (const account of accounts) {
          try {
            const result = await Promise.race([
              account.provider === 'gmail_oauth' || account.oauthRefreshToken
                ? checkGmailOAuthReplies(account.id)
                : checkAccountReplies(account),
              new Promise<never>((_, reject) => {
                setTimeout(() => reject(new Error(`Account check timed out for ${account.email}`)), 25000);
              }),
            ]);
            totalChecked += result.checked;
            totalReplies += result.replies;
          } catch (err) {
            console.error(`Failed to check replies for ${account.email}:`, err);
          }
        }
      })(),
      timeoutPromise,
    ]);
  } catch (err) {
    console.error('[EmailListener] Overall check failed:', err);
  }

  return { checked: totalChecked, replies: totalReplies };
}

async function checkGmailOAuthReplies(accountId: string): Promise<{ checked: number; replies: number }> {
  const { checkGmailReplies } = await import('./gmail-oauth');
  return checkGmailReplies(accountId);
}

async function checkAccountReplies(account: EmailAccount): Promise<{ checked: number; replies: number }> {
  // Skip accounts without IMAP credentials
  if (!account.imapHost || !account.imapPass) {
    console.log(`[EmailListener] Skipping ${account.email} — no IMAP credentials configured`);
    return { checked: 0, replies: 0 };
  }

  const imapHost = account.imapHost;
  const imapPort = account.imapPort || 993;
  const password = decrypt(account.imapPass).replace(/\s+/g, '');

  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: account.imapUser || account.email,
      password: password,
      host: imapHost,
      port: imapPort,
      tls: true,
      tlsOptions: { rejectUnauthorized: false },
      connTimeout: 10000,
      authTimeout: 10000,
    });

    let checked = 0;
    let replies = 0;
    let settled = false;

    // Connection timeout fallback
    const connTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        imap.end();
        reject(new Error(`IMAP connection timeout for ${account.email}`));
      }
    }, 15000);

    imap.once('ready', () => {
      clearTimeout(connTimer);
      imap.openBox('INBOX', true, (err) => {
        if (err) {
          if (!settled) {
            settled = true;
            imap.end();
            reject(err);
          }
          return;
        }

        // Search for unseen (unread) emails
        imap.search(['UNSEEN'], (err, results) => {
          if (err || !results || results.length === 0) {
            if (!settled) {
              settled = true;
              imap.end();
              resolve({ checked: 0, replies: 0 });
            }
            return;
          }

          checked = results.length;
          const f = imap.fetch(results, { bodies: '' });

          // Collect all parsed emails first, then process sequentially
          const parsedEmails: any[] = [];

          f.on('message', (msg) => {
            msg.on('body', (stream) => {
              simpleParser(stream).then((parsed) => {
                parsedEmails.push(parsed);
              }).catch((err) => {
                console.error('Failed to parse email:', err);
              });
            });
          });

          f.on('error', (err) => {
            console.error('Fetch error:', err);
          });

          f.on('end', async () => {
            if (settled) return;
            settled = true;
            clearTimeout(connTimer);

            // Process emails sequentially to avoid connection pool exhaustion
            for (const parsed of parsedEmails) {
              try {
                const trackingId = extractTrackingId(parsed);

                if (trackingId) {
                  await processReply(parsed, trackingId, account.id);
                  replies++;
                } else {
                  await processReplyBySender(parsed, account.id);
                }
              } catch (err) {
                console.error('Failed to process email:', err);
              }
            }

            imap.end();
            resolve({ checked, replies });
          });
        });
      });
    });

    imap.once('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(connTimer);
        reject(err);
      }
    });

    imap.once('end', () => {
      if (!settled) {
        settled = true;
        clearTimeout(connTimer);
        resolve({ checked, replies });
      }
    });

    imap.connect();
  });
}

function extractTrackingId(parsed: any): string | null {
  // Check headers for our tracking ID - mailparser puts headers in parsed.headers
  const headers = parsed.headers || {};

  // Check X-LeadFlowX-Tracking header (case-insensitive)
  const trackingHeader =
    headers['x-leadflowx-tracking'] ||
    headers['X-LeadFlowX-Tracking'] ||
    headers['X-Leadflowx-Tracking'];

  if (trackingHeader) {
    return typeof trackingHeader === 'string' ? trackingHeader.trim() : null;
  }

  // Check In-Reply-To header for reply tracking
  const inReplyTo =
    headers['in-reply-to'] ||
    headers['In-Reply-To'] ||
    headers['In-Reply-To'];

  if (inReplyTo) {
    const messageId = typeof inReplyTo === 'string' ? inReplyTo.trim() : '';
    if (messageId) {
      return `reply:${messageId}`;
    }
  }

  // Check References header (some email clients use this instead of In-Reply-To)
  const references =
    headers['references'] ||
    headers['References'];

  if (references) {
    const refMessageId = typeof references === 'string' ? references.trim().split(/\s+/).pop() || '' : '';
    if (refMessageId) {
      return `reply:${refMessageId}`;
    }
  }

  // Check body for tracking comment (fallback, often stripped by email clients)
  const body = parsed.text || parsed.html || '';
  const match = body.match(/<!--\s*tracking:(trk_[\w]+)\s*-->/);
  return match ? match[1] : null;
}

export async function processReply(parsed: any, trackingId: string, accountId: string): Promise<void> {
  let sequenceEmail = null;
  let lead = null;
  let sequence = null;

  // Handle reply tracking via In-Reply-To header
  if (trackingId.startsWith('reply:')) {
    const originalMessageId = trackingId.substring(6);
    // Find the event with this messageId
    const event = await prisma.event.findFirst({
      where: {
        type: 'email_sent',
        data: { contains: originalMessageId },
      },
    });

    if (!event || !event.leadId) return;

    lead = await prisma.lead.findUnique({ where: { id: event.leadId } });
    if (!lead) return;

    // Find the sequence email for this lead
    sequence = await prisma.emailSequence.findFirst({
      where: { leadId: lead.id, status: 'active' },
      include: { emails: { orderBy: { step: 'desc' }, take: 1 } },
    });

    if (!sequence || sequence.emails.length === 0) return;
    sequenceEmail = sequence.emails[0];
  } else {
    // Original tracking ID approach
    sequenceEmail = await prisma.sequenceEmail.findUnique({
      where: { trackingId },
    });

    if (!sequenceEmail || sequenceEmail.status !== 'sent') return;

    sequence = await prisma.emailSequence.findUnique({
      where: { id: sequenceEmail.sequenceId },
    });

    if (!sequence) return;

    lead = await prisma.lead.findUnique({
      where: { id: sequence.leadId },
    });

    if (!lead) return;
  }

  // Check if we already have this reply
  const existingReply = await prisma.emailReply.findFirst({
    where: {
      leadId: lead.id,
      fromEmail: parsed.from?.value[0]?.address || '',
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // Last 24 hours
    },
  });

  if (existingReply) return;

  const replyBody = parsed.text || stripHtml(parsed.html || '');
  const fromEmail = parsed.from?.value[0]?.address || '';
  const fromName = parsed.from?.value[0]?.name || '';

  // Create reply record
  const reply = await prisma.emailReply.create({
    data: {
      sequenceEmailId: sequenceEmail.id,
      leadId: lead.id,
      fromEmail,
      fromName,
      subject: parsed.subject || null,
      body: replyBody,
    },
  });

  // Analyze sentiment
  try {
    const analysis = await analyzeReplySentiment(replyBody, parsed.subject || '', lead.name, lead.company || '');

    await prisma.emailReply.update({
      where: { id: reply.id },
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        summary: analysis.summary,
        suggestedAction: analysis.suggestedAction,
        urgency: analysis.urgency,
        keyPoints: JSON.stringify(analysis.keyPoints),
        analyzed: true,
      },
    });

    // Auto-update lead stage
    if (analysis.sentiment === 'positive' || analysis.sentiment === 'interested') {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { pipelineStage: 'READY_FOR_HUMAN' },
      });
    }

    // Cancel sequence if negative
    if (analysis.sentiment === 'negative' || analysis.sentiment === 'not_interested') {
      await prisma.emailSequence.update({
        where: { id: sequence.id },
        data: { status: 'cancelled' },
      });
    }

    // Create notification
    await createNotification({
      type: 'reply_received',
      title: `Reply from ${lead.name}`,
      message: analysis.summary || 'Lead replied to your email',
      leadId: lead.id,
      organizationId: lead.organizationId,
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        suggestedAction: analysis.suggestedAction,
        urgency: analysis.urgency,
      },
    });
  } catch (err) {
    console.error('Failed to analyze reply:', err);
  }
}

async function processReplyBySender(parsed: any, accountId: string): Promise<void> {
  const fromEmail = parsed.from?.value[0]?.address || '';
  if (!fromEmail) return;

  // Find lead by email
  const lead = await prisma.lead.findFirst({
    where: { email: fromEmail },
  });

  if (!lead) return;

  // Check if there's an active sequence for this lead
  const sequence = await prisma.emailSequence.findFirst({
    where: {
      leadId: lead.id,
      status: 'active',
    },
  });

  if (!sequence) return;

  // Check if we already have this reply
  const existingReply = await prisma.emailReply.findFirst({
    where: {
      leadId: lead.id,
      fromEmail,
      createdAt: {
        gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
      },
    },
  });

  if (existingReply) return;

  const replyBody = parsed.text || stripHtml(parsed.html || '');

  const reply = await prisma.emailReply.create({
    data: {
      leadId: lead.id,
      fromEmail,
      fromName: parsed.from?.value[0]?.name || '',
      subject: parsed.subject || null,
      body: replyBody,
    },
  });

  // Analyze sentiment
  try {
    const analysis = await analyzeReplySentiment(replyBody, parsed.subject || '', lead.name, lead.company || '');

    await prisma.emailReply.update({
      where: { id: reply.id },
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        summary: analysis.summary,
        suggestedAction: analysis.suggestedAction,
        urgency: analysis.urgency,
        keyPoints: JSON.stringify(analysis.keyPoints),
        analyzed: true,
      },
    });

    await createNotification({
      type: 'reply_received',
      title: `Reply from ${lead.name}`,
      message: analysis.summary || 'Lead replied to your email',
      leadId: lead.id,
      organizationId: lead.organizationId,
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
      },
    });
  } catch (err) {
    console.error('Failed to analyze reply:', err);
  }
}

async function analyzeReplySentiment(emailBody: string, subject: string, leadName: string, companyName: string) {
  const result = await callAI([
    {
      role: 'system',
      content: `You are a B2B sales email sentiment analyzer. Analyze the reply and classify it.

Respond in JSON format:
{
  "sentiment": "positive" | "negative" | "neutral" | "interested" | "not_interested" | "busy" | "asking_questions",
  "confidence": 0-100,
  "summary": "Brief summary of the reply (1-2 sentences)",
  "suggestedAction": "schedule_call" | "send_info" | "follow_up_later" | "remove_from_sequence" | "manual_review",
  "urgency": "low" | "medium" | "high",
  "keyPoints": ["point1", "point2"]
}`,
    },
    {
      role: 'user',
      content: `Analyze this email reply:

Subject: ${subject || '(no subject)'}
From: ${leadName} at ${companyName}

Reply:
${emailBody}`,
    },
  ]);

  const cleaned = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned);
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
