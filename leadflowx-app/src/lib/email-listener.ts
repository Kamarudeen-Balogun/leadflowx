export const runtime = 'nodejs';

import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { prisma } from './prisma';
import { decrypt } from './encryption';
import { callAI } from './ai-agent';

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

  for (const account of accounts) {
    try {
      const result = await checkAccountReplies(account);
      totalChecked += result.checked;
      totalReplies += result.replies;
    } catch (err) {
      console.error(`Failed to check replies for ${account.email}:`, err);
    }
  }

  return { checked: totalChecked, replies: totalReplies };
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

    imap.once('ready', () => {
      imap.openBox('INBOX', true, (err) => {
        if (err) {
          imap.end();
          reject(err);
          return;
        }

        // Search for unseen (unread) emails
        imap.search(['UNSEEN'], (err, results) => {
          if (err || !results || results.length === 0) {
            imap.end();
            resolve({ checked: 0, replies: 0 });
            return;
          }

          checked = results.length;
          const f = imap.fetch(results, { bodies: '' });

          f.on('message', (msg) => {
            msg.on('body', async (stream) => {
              try {
                const parsed = await simpleParser(stream);

                // Check if this is a reply to one of our emails
                const trackingId = extractTrackingId(parsed);

                if (trackingId) {
                  await processReply(parsed, trackingId, account.id);
                  replies++;
                } else {
                  // Try to match by sender email
                  await processReplyBySender(parsed, account.id);
                }
              } catch (err) {
                console.error('Failed to parse email:', err);
              }
            });
          });

          f.on('error', (err) => {
            console.error('Fetch error:', err);
          });

          f.on('end', () => {
            imap.end();
            resolve({ checked, replies });
          });
        });
      });
    });

    imap.once('error', (err) => {
      reject(err);
    });

    imap.connect();
  });
}

function extractTrackingId(parsed: any): string | null {
  // Check headers for our tracking ID
  const headers = parsed.headerLines || [];
  for (const header of headers) {
    if (header.key.toLowerCase() === 'x-leadflowx-tracking') {
      return header.line.split(':')[1]?.trim() || null;
    }
  }

  // Check In-Reply-To header for reply tracking
  for (const header of headers) {
    if (header.key.toLowerCase() === 'in-reply-to') {
      const messageId = header.line.split(':')[1]?.trim() || '';
      // We'll match this against stored message IDs
      return `reply:${messageId}`;
    }
  }

  // Check body for tracking comment (fallback, often stripped by email clients)
  const body = parsed.text || parsed.html || '';
  const match = body.match(/<!--\s*tracking:(trk_[\w]+)\s*-->/);
  return match ? match[1] : null;
}

async function processReply(parsed: any, trackingId: string, accountId: string): Promise<void> {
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
    await prisma.notification.create({
      data: {
        type: 'reply_received',
        title: `Reply from ${lead.name}`,
        message: analysis.summary || 'Lead replied to your email',
        leadId: lead.id,
        data: JSON.stringify({
          sentiment: analysis.sentiment,
          confidence: analysis.confidence,
          suggestedAction: analysis.suggestedAction,
          urgency: analysis.urgency,
        }),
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
  const lead = await prisma.lead.findUnique({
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

    await prisma.notification.create({
      data: {
        type: 'reply_received',
        title: `Reply from ${lead.name}`,
        message: analysis.summary || 'Lead replied to your email',
        leadId: lead.id,
        data: JSON.stringify({
          sentiment: analysis.sentiment,
          confidence: analysis.confidence,
        }),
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
