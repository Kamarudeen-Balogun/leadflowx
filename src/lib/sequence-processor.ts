import { prisma } from './prisma';
import { sendEmail } from './email-sender';

export async function processSequences(): Promise<{
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
}> {
  const stats = { processed: 0, sent: 0, failed: 0, skipped: 0 };

  const activeSequences = await prisma.emailSequence.findMany({
    where: { status: 'active' },
    include: {
      emails: {
        orderBy: { step: 'asc' },
      },
    },
  });

  for (const sequence of activeSequences) {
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

    const nextEmail = sequence.emails.find(
      (e: any) => e.status === 'ready' && e.scheduledAt && e.scheduledAt <= now,
    );

    if (!nextEmail) {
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

    const htmlBody = nextEmail.htmlBody || `<p>${nextEmail.body.replace(/\n/g, '<br>')}</p>`;

    // Atomically claim this email before sending. `updateMany` with a status
    // guard is a compare-and-set: only one worker can flip 'ready' -> 'sending'.
    // Without this, two overlapping cron runs would each find the same 'ready'
    // email and send it twice.
    const claim = await prisma.sequenceEmail.updateMany({
      where: { id: nextEmail.id, status: 'ready' },
      data: { status: 'sending' },
    });
    if (claim.count === 0) {
      // Another run already claimed it; don't send.
      stats.skipped++;
      continue;
    }

    const result = await sendEmail({
      to: lead.email,
      subject: nextEmail.subject,
      html: htmlBody,
      accountId: sequence.emailAccountId || undefined,
      leadId: lead.id,
      sequenceId: sequence.id,
      sequenceEmailId: nextEmail.id,
      senderName: sequence.senderName || undefined,
      senderTitle: sequence.senderTitle || undefined,
      senderCompany: sequence.senderCompany || undefined,
      templateStyle: sequence.templateStyle || 'professional',
    });

    if (result.success) {
      stats.sent++;

      // Mark the email we just sent as 'sent'. This was previously missing, so
      // the email stayed 'ready' with a past scheduledAt and was re-sent on
      // EVERY subsequent cron tick — the source of the duplicate sends.
      await prisma.sequenceEmail.update({
        where: { id: nextEmail.id },
        data: { status: 'sent', sentAt: new Date() },
      });

      const sentStep = nextEmail.step;
const followingEmail = sequence.emails.find(
         (e: any) => e.step === sentStep + 1 && e.status === 'draft',
       );

      if (followingEmail) {
        const intervalMs = getIntervalMs(
          followingEmail.intervalValue || sequence.intervalValue,
          followingEmail.intervalUnit || sequence.intervalUnit,
        );
        await prisma.sequenceEmail.update({
          where: { id: followingEmail.id },
          data: {
            status: 'ready',
            scheduledAt: new Date(now.getTime() + intervalMs),
          },
        });
      } else {
const allDone = sequence.emails.every(
           (e: any) => e.step <= sentStep || e.status === 'cancelled',
         );
        if (allDone) {
          await prisma.emailSequence.update({
            where: { id: sequence.id },
            data: { status: 'completed' },
          });
        }
      }
    } else {
      stats.failed++;
      // Release the claim as 'failed' so it isn't retried in a tight loop.
      await prisma.sequenceEmail.update({
        where: { id: nextEmail.id },
        data: { status: 'failed' },
      });
      console.error(`Failed to send email for sequence ${sequence.id}:`, result.error);
    }
  }

  return stats;
}

function getIntervalMs(value: number, unit: string): number {
  switch (unit) {
    case 'minutes': return value * 60 * 1000;
    case 'hours': return value * 60 * 60 * 1000;
    case 'days': return value * 24 * 60 * 60 * 1000;
    default: return value * 24 * 60 * 60 * 1000;
  }
}
