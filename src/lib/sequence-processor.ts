import { prisma } from './prisma';
import { sendEmail } from './email-sender';

export async function processSequences(): Promise<{
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
}> {
  const stats = { processed: 0, sent: 0, failed: 0, skipped: 0 };

  // Bound the work per run. This job is invoked on a schedule (pg_cron, every
  // ~2 min) inside a serverless function with a hard ~10s wall-clock limit, so
  // it must never try to drain every active sequence in one pass. We take a
  // capped batch and rely on the next tick to pick up the rest; a soft deadline
  // stops mid-batch well before the platform timeout. Ordering by updatedAt asc
  // gives least-recently-touched sequences priority so nothing starves.
  const BATCH_LIMIT = 50;
  const SOFT_DEADLINE_MS = 8000;
  const startedAt = Date.now();

  const activeSequences = await prisma.emailSequence.findMany({
    where: { status: 'active' },
    include: {
      emails: {
        orderBy: { step: 'asc' },
      },
    },
    orderBy: { updatedAt: 'asc' },
    take: BATCH_LIMIT,
  });

  for (const sequence of activeSequences) {
    // Stop before the platform kills us mid-write; the next scheduled tick
    // resumes with the remaining sequences.
    if (Date.now() - startedAt > SOFT_DEADLINE_MS) break;

    stats.processed++;

    const lead = await prisma.lead.findUnique({
      where: { id: sequence.leadId },
    });

    if (!lead) {
      await prisma.emailSequence.update({
        where: { id: sequence.id },
        data: { status: 'cancelled' },
      });
      continue;
    }

    if (lead.unsubscribed) {
      await prisma.emailSequence.update({
        where: { id: sequence.id },
        data: { status: 'cancelled' },
      });
      stats.skipped++;
      continue;
    }

    const now = new Date();

    // Skip if business hours only and we're outside biz hours
    if (sequence.businessHoursOnly && !isBusinessHours(now, sequence.timezone)) {
      stats.skipped++;
      continue;
    }

    const readyEmails = sequence.emails.filter(
      (e: any) => e.status === 'ready' && e.scheduledAt && e.scheduledAt <= now,
    );

    if (readyEmails.length === 0) {
      const hasPending = sequence.emails.some(
        (e: any) => e.status === 'ready' || e.status === 'draft',
      );

      if (!hasPending) {
        await prisma.emailSequence.update({
          where: { id: sequence.id },
          data: { status: 'completed' },
        });
      }
      continue;
    }

    // Process each ready email (usually just one at a time)
    for (const nextEmail of readyEmails) {
      // If this is an A/B variant, pick one variant to send
      if (nextEmail.variantOf) {
        // This is a B variant — the A variant handles selection
        continue;
      }

      let emailToSend = nextEmail;

      // Check if this step has A/B variants
      const variants = sequence.emails.filter(
        (e: any) => e.variantOf === nextEmail.id && e.status === 'ready',
      );
      if (variants.length > 0) {
        emailToSend = pickVariant(nextEmail, variants);
        // Cancel the variant we didn't pick
        const skippedIds = [nextEmail, ...variants]
          .filter((e: any) => e.id !== emailToSend.id)
          .map((e: any) => e.id);
        if (skippedIds.length > 0) {
          await prisma.sequenceEmail.updateMany({
            where: { id: { in: skippedIds } },
            data: { status: 'skipped' },
          });
        }
      }

      // Check condition before sending
      if (emailToSend.conditionType && emailToSend.conditionParentStep) {
        const conditionMet = await evaluateCondition(
          sequence.id,
          emailToSend.conditionType,
          emailToSend.conditionParentStep,
        );
        if (!conditionMet) {
          await prisma.sequenceEmail.update({
            where: { id: emailToSend.id },
            data: { status: 'skipped' },
          });
          advanceToNextStep(sequence, emailToSend, now);
          stats.skipped++;
          continue;
        }
      }

      const htmlBody = emailToSend.htmlBody || `<p>${emailToSend.body.replace(/\n/g, '<br>')}</p>`;

      const claim = await prisma.sequenceEmail.updateMany({
        where: { id: emailToSend.id, status: 'ready' },
        data: { status: 'sending' },
      });
      if (claim.count === 0) {
        stats.skipped++;
        continue;
      }

      const result = await sendEmail({
        to: lead.email,
        subject: emailToSend.subject,
        html: htmlBody,
        accountId: sequence.emailAccountId || undefined,
        leadId: lead.id,
        sequenceId: sequence.id,
        sequenceEmailId: emailToSend.id,
        senderName: sequence.senderName || undefined,
        senderTitle: sequence.senderTitle || undefined,
        senderCompany: sequence.senderCompany || undefined,
        templateStyle: sequence.templateStyle || 'professional',
      });

      if (result.success) {
        stats.sent++;

        await prisma.sequenceEmail.update({
          where: { id: emailToSend.id },
          data: { status: 'sent', sentAt: new Date() },
        });

        await advanceToNextStep(sequence, emailToSend, now);
      } else {
        stats.failed++;
        await prisma.sequenceEmail.update({
          where: { id: emailToSend.id },
          data: { status: 'failed' },
        });
        console.error(`Failed to send email for sequence ${sequence.id}:`, result.error);
      }
    }
  }

  return stats;
}

async function advanceToNextStep(
  sequence: any,
  sentEmail: any,
  now: Date,
) {
  const sentStep = sentEmail.step;

  // Find the next step(s) — could be conditional branches at the same step number
  const nextStepEmails = sequence.emails.filter(
    (e: any) =>
      e.step > sentStep &&
      (e.status === 'draft' || e.status === 'ready') &&
      !e.variantOf, // Only primary emails, not B variants
  );

  if (nextStepEmails.length === 0) {
    const allDone = sequence.emails.every(
      (e: any) =>
        e.step <= sentStep ||
        e.status === 'sent' ||
        e.status === 'cancelled' ||
        e.status === 'skipped',
    );
    if (allDone) {
      await prisma.emailSequence.update({
        where: { id: sequence.id },
        data: { status: 'completed' },
      });
    }
    return;
  }

  // Find the immediate next step number
  const nextStep = Math.min(...nextStepEmails.map((e: any) => e.step));
  const emailsAtNextStep = nextStepEmails.filter((e: any) => e.step === nextStep);

  for (const email of emailsAtNextStep) {
    const intervalMs = getIntervalMs(
      email.intervalValue || sequence.intervalValue,
      email.intervalUnit || sequence.intervalUnit,
    );
    let scheduledTime = new Date(now.getTime() + intervalMs);

    // If business hours only, push to next business hour window
    if (sequence.businessHoursOnly) {
      scheduledTime = nextBusinessHour(scheduledTime, sequence.timezone);
    }

    await prisma.sequenceEmail.update({
      where: { id: email.id },
      data: {
        status: 'ready',
        scheduledAt: scheduledTime,
      },
    });

    // Also ready up any B variants for this email
    const bVariants = sequence.emails.filter(
      (e: any) => e.variantOf === email.id && e.status === 'draft',
    );
    for (const v of bVariants) {
      await prisma.sequenceEmail.update({
        where: { id: v.id },
        data: { status: 'ready', scheduledAt: scheduledTime },
      });
    }
  }
}

async function evaluateCondition(
  sequenceId: string,
  conditionType: string,
  parentStep: number,
): Promise<boolean> {
  const parentEmail = await prisma.sequenceEmail.findFirst({
    where: { sequenceId, step: parentStep, status: 'sent' },
  });

  if (!parentEmail || !parentEmail.trackingId) return false;

  const events = await prisma.emailEvent.findMany({
    where: { trackingId: parentEmail.trackingId },
  });

  const hasOpen = events.some((e: any) => e.type === 'open');
  const hasClick = events.some((e: any) => e.type === 'click');
  const hasReply = events.some((e: any) => e.type === 'reply');

  switch (conditionType) {
    case 'if_opened':
      return hasOpen;
    case 'if_not_opened':
      return !hasOpen;
    case 'if_clicked':
      return hasClick;
    case 'if_not_clicked':
      return !hasClick;
    case 'if_replied':
      return hasReply;
    case 'if_not_replied':
      return !hasReply;
    default:
      return true;
  }
}

function pickVariant(primary: any, variants: any[]): any {
  const all = [primary, ...variants];
  const totalWeight = all.reduce((sum: number, e: any) => sum + (e.sendWeight || 100), 0);
  let random = Math.random() * totalWeight;
  for (const email of all) {
    random -= email.sendWeight || 100;
    if (random <= 0) return email;
  }
  return primary;
}

function isBusinessHours(date: Date, timezone: string): boolean {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
      weekday: 'short',
    });
    const parts = formatter.formatToParts(date);
    const hour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
    const weekday = parts.find((p) => p.type === 'weekday')?.value || '';

    const isWeekend = weekday === 'Sat' || weekday === 'Sun';
    if (isWeekend) return false;

    return hour >= 9 && hour < 17;
  } catch {
    return true;
  }
}

function nextBusinessHour(date: Date, timezone: string): Date {
  const candidate = new Date(date);
  for (let i = 0; i < 7 * 24; i++) {
    if (isBusinessHours(candidate, timezone)) return candidate;
    candidate.setMinutes(candidate.getMinutes() + 30);
  }
  return date;
}

function getIntervalMs(value: number, unit: string): number {
  switch (unit) {
    case 'minutes': return value * 60 * 1000;
    case 'hours': return value * 60 * 60 * 1000;
    case 'days': return value * 24 * 60 * 60 * 1000;
    default: return value * 24 * 60 * 60 * 1000;
  }
}
