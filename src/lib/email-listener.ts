export const runtime = 'nodejs';

import Imap from 'imap';
import { prisma } from './prisma';
import { decrypt } from './encryption';
import { callAI } from './ai-agent';
import { createNotification } from './notifications';

// mailparser is a heavy dependency (MIME parsing + iconv encoding tables). It is
// only needed when an unseen message actually has to be parsed — which most cron
// ticks never hit. Load it lazily (cached) so idle check-email-replies cold starts
// never pay its module-evaluation cost. Mirrors the lazy import of gmail-oauth.
type SimpleParser = typeof import('mailparser')['simpleParser'];
let _simpleParser: SimpleParser | null = null;
async function loadSimpleParser(): Promise<SimpleParser> {
  if (!_simpleParser) {
    const mod = await import('mailparser');
    _simpleParser = mod.simpleParser;
  }
  return _simpleParser;
}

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

export async function checkEmailReplies(
  organizationId?: string,
): Promise<{ checked: number; replies: number }> {
  const accounts = await prisma.emailAccount.findMany({
    // When an organizationId is supplied (a user clicking "Check replies"), scan
    // only that org's mailboxes — never every account on the platform. The cron
    // path passes nothing and scans all active accounts across orgs.
    where: { isActive: true, ...(organizationId ? { organizationId } : {}) },
  });

  // Idle-tick fast path: with no active mailboxes there is nothing to poll, so
  // return before arming any timers or connections. This is the common cron case.
  if (accounts.length === 0) {
    return { checked: 0, replies: 0 };
  }

  let totalChecked = 0;
  let totalReplies = 0;

  // Add overall timeout to prevent serverless function timeout. This must stay
  // comfortably under the route's maxDuration so the handler can still return a
  // JSON result instead of Vercel killing it with a 504. The handle is cleared in
  // `finally` so a fast, successful run doesn't keep a 45s timer (and the lambda)
  // alive after the work is done.
  let overallTimer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    overallTimer = setTimeout(() => reject(new Error('Email check timed out')), 45000);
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
                setTimeout(() => reject(new Error(`Account check timed out for ${account.email}`)), 20000);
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
  } finally {
    if (overallTimer) clearTimeout(overallTimer);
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
      // SEC-A26: verify the mail server's TLS certificate. This is a credentialed
      // channel (IMAP user + decrypted password) carrying private mail, so a
      // silently-accepted certificate = MITM of both the mail and the creds.
      // `servername` pins SNI / hostname verification to the configured host.
      tlsOptions: { rejectUnauthorized: true, servername: imapHost },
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
          // Load the heavy MIME parser lazily — only now that we actually have
          // unseen messages to parse. Idle ticks never reach this point, so they
          // never pay mailparser's evaluation cost.
          loadSimpleParser().then((simpleParser) => {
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
                  const processed = await processIncomingEmail(parsed, account.id);
                  if (processed) replies++;
                } catch (err) {
                  console.error('Failed to process email:', err);
                }
              }

              imap.end();
              resolve({ checked, replies });
            });
          }).catch((err) => {
            console.error('Failed to load email parser:', err);
            if (!settled) {
              settled = true;
              imap.end();
              resolve({ checked, replies });
            }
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

// Pull a header value that may live on a mailparser Map, a plain object
// (Gmail path builds one), or as a convenience field on the parsed object.
function getHeader(parsed: any, name: string): string {
  const lower = name.toLowerCase();
  const headers = parsed.headers;
  if (headers) {
    if (typeof headers.get === 'function') {
      const v = headers.get(lower);
      if (v) return typeof v === 'string' ? v : String(v);
    } else if (typeof headers === 'object') {
      const v = headers[lower] ?? headers[name];
      if (v) return typeof v === 'string' ? v : String(v);
    }
  }
  return '';
}

// Extract every RFC-822 message-id token (the <...@...> forms) from a header
// value. In-Reply-To usually has one; References can have several.
function extractMessageIds(value: string): string[] {
  if (!value) return [];
  const bracketed = value.match(/<[^>]+>/g);
  if (bracketed && bracketed.length) return bracketed.map((s) => s.trim());
  const bare = value.trim();
  return bare ? [`<${bare.replace(/^<|>$/g, '')}>`] : [];
}

// Turn "Name <email@x>" or a bare address into just the address, lowercased.
function extractEmailAddress(parsed: any): string {
  // mailparser gives a structured address object
  const structured = parsed.from?.value?.[0]?.address;
  const raw = structured || getHeader(parsed, 'from') || '';
  const match = raw.match(/<([^>]+)>/);
  const addr = match ? match[1] : raw;
  return addr.trim().toLowerCase();
}

function extractFromName(parsed: any): string {
  const structured = parsed.from?.value?.[0]?.name;
  if (structured) return structured;
  const raw = getHeader(parsed, 'from');
  const nameMatch = raw.match(/^\s*"?([^"<]+?)"?\s*</);
  return nameMatch ? nameMatch[1].trim() : '';
}

interface ReplyTarget {
  sentEmail: { id: string; leadId: string | null; organizationId: string; isTest: boolean; trackingId: string } | null;
  lead: { id: string; name: string; company: string | null; organizationId: string } | null;
  matchedBy: 'message-id' | 'sender' | 'none';
}

// Resolve which sent email / lead an incoming message is replying to.
// Primary signal: In-Reply-To / References pointing at a Message-ID we set.
// Fallback: the sender address matches a lead we've emailed.
async function resolveReplyTarget(parsed: any, accountId: string): Promise<ReplyTarget> {
  const inReplyTo = getHeader(parsed, 'in-reply-to');
  const references = getHeader(parsed, 'references');
  const candidateIds = [...extractMessageIds(inReplyTo), ...extractMessageIds(references)];

  if (candidateIds.length) {
    const sentEmail = await prisma.sentEmail.findFirst({
      where: { messageId: { in: candidateIds } },
    });
    if (sentEmail) {
      const lead = sentEmail.leadId
        ? await prisma.lead.findUnique({ where: { id: sentEmail.leadId } })
        : null;
      return { sentEmail, lead, matchedBy: 'message-id' };
    }
  }

  // Fallback: match by sender address against a lead we have sent to.
  const fromEmail = extractEmailAddress(parsed);
  if (fromEmail) {
    const account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
    const orgId = account?.organizationId;
    const lead = await prisma.lead.findFirst({
      where: orgId
        ? { email: { equals: fromEmail, mode: 'insensitive' }, organizationId: orgId }
        : { email: { equals: fromEmail, mode: 'insensitive' } },
    });
    if (lead) {
      // Only treat it as a reply if we've actually emailed this lead.
      const priorSend = await prisma.sentEmail.findFirst({ where: { leadId: lead.id } });
      if (priorSend) {
        return { sentEmail: priorSend, lead, matchedBy: 'sender' };
      }
    }

    // A reply to a TEST email whose sender isn't a lead: confirm the round-trip
    // matched via message-id above already handles the tracked case. If we get
    // here with no lead, still surface it when it maps to a test send.
  }

  return { sentEmail: null, lead: null, matchedBy: 'none' };
}

// Unified entry point for every fetched inbound message (IMAP + Gmail).
// Returns true when a reply was recorded.
export async function processIncomingEmail(parsed: any, accountId: string): Promise<boolean> {
  const target = await resolveReplyTarget(parsed, accountId);
  if (target.matchedBy === 'none') return false;

  const fromEmail = extractEmailAddress(parsed);
  const fromName = extractFromName(parsed);
  const replyBody = parsed.text || stripHtml(parsed.html || '');
  const subject = parsed.subject || getHeader(parsed, 'subject') || null;

  const { sentEmail, lead } = target;
  const organizationId = lead?.organizationId || sentEmail?.organizationId;
  if (!organizationId) return false;

  // No lead attached. This is only reachable via a message-id match (the sender
  // fallback always resolves a lead), so it means one of:
  //   a) a reply to a TEST send (leadId is null by design) — notify, no lead, or
  //   b) a reply to a production send whose lead row was since deleted — skip.
  // Guard on isTest so a stale production send can never be mislabeled a "test".
  if (!lead) {
    if (!sentEmail?.isTest) return false;

    // The INBOX is opened read-only, so an unread reply is re-fetched every
    // poll. Dedup on (org + sender) within 24h so we notify once, not forever.
    const alreadyNotified = await prisma.notification.findFirst({
      where: {
        organizationId,
        type: 'reply_received',
        message: { contains: fromEmail || 'unknown sender' },
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    if (alreadyNotified) return false;

    await createNotification({
      type: 'reply_received',
      title: 'Test reply detected',
      message: `Reply received from ${fromEmail || 'unknown sender'} — reply detection is working.`,
      organizationId,
      skipDedup: true,
      data: { isTest: true, fromEmail, subject },
    });
    return true;
  }

  // Dedup: same lead + sender within the last 24h.
  const existingReply = await prisma.emailReply.findFirst({
    where: {
      leadId: lead.id,
      fromEmail,
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
  });
  if (existingReply) return false;

  // Link the reply to a sequence email only if one happens to exist — but never
  // require it. Manual and test-triggered sends have no sequence.
  const sequenceEmail = await prisma.sequenceEmail.findFirst({
    where: { sequence: { leadId: lead.id } },
    orderBy: { sentAt: 'desc' },
  });

  const reply = await prisma.emailReply.create({
    data: {
      sequenceEmailId: sequenceEmail?.id || null,
      leadId: lead.id,
      fromEmail,
      fromName,
      subject,
      body: replyBody,
    },
  });

  // ── Pause active sequences on ANY reply ─────────────────────────────────────
  // A reply means engagement — stop automated follow-ups until a human decides.
  await prisma.emailSequence.updateMany({
    where: { leadId: lead.id, status: 'active' },
    data: { status: 'paused' },
  });

  // Record an EmailEvent for the tracking pipeline
  if (sentEmail?.trackingId) {
    await prisma.emailEvent.create({
      data: { trackingId: sentEmail.trackingId, type: 'reply' },
    }).catch(() => {}); // non-critical
  }

  try {
    const analysis = await analyzeReplySentiment(replyBody, subject || '', lead.name, lead.company || '', organizationId);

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

    // Auto-advance hot leads.
    if (analysis.sentiment === 'positive' || analysis.sentiment === 'interested') {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { pipelineStage: 'READY_FOR_HUMAN' },
      });
    }

    // Cancel any active sequence on a clear no.
    if (analysis.sentiment === 'negative' || analysis.sentiment === 'not_interested') {
      await prisma.emailSequence.updateMany({
        where: { leadId: lead.id, status: 'active' },
        data: { status: 'cancelled' },
      });
    }

    await createNotification({
      type: 'reply_received',
      title: `Reply from ${lead.name}`,
      message: analysis.summary || 'Lead replied to your email',
      leadId: lead.id,
      organizationId,
      data: {
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        suggestedAction: analysis.suggestedAction,
        urgency: analysis.urgency,
      },
    });
  } catch (err) {
    console.error('Failed to analyze reply:', err);
    // Reply is still recorded; notify without sentiment so it isn't missed.
    await createNotification({
      type: 'reply_received',
      title: `Reply from ${lead.name}`,
      message: 'Lead replied to your email',
      leadId: lead.id,
      organizationId,
    });
  }

  return true;
}

async function analyzeReplySentiment(emailBody: string, subject: string, leadName: string, companyName: string, organizationId?: string) {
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
  ], { organizationId });

  const cleaned = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned);
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
