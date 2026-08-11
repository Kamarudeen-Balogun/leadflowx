import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertCronAuth } from '@/lib/cron-auth';

// Called by Supabase pg_cron weekly. Retention/GC job: strips the heavy body
// text off email rows older than the retention window so storage-per-org stops
// growing without bound. It NEVER deletes rows — trackingId/messageId (reply
// matching), sentiment/summary (AI analysis) and all metadata stay intact, so
// the inbox list still conveys meaning and inbound replies still map back to the
// email that triggered them. Only the bulky text is dropped.
//
// What gets trimmed past the window:
//   • sent_emails.body      -> NULL   (one-off/manual send bodies; display then
//                                       shows the honest "not archived" note)
//   • email_replies.body    -> ''     (inbound text; column is NOT NULL so we
//                                       empty rather than null it)
//   • sequence_emails.htmlBody -> NULL (the heavyweight wrapped HTML). We keep
//                                       sequence_emails.body (the plaintext twin)
//                                       so the thread still renders — sequences
//                                       show no degradation at all.
// AI fields (summary/keyPoints/sentiment) and reply-matching anchors are left
// untouched on every table.
//
// Runs in batches so the very first pass over a large backlog can't exceed the
// route budget or hold a long row-lock.

export const maxDuration = 60;

// Keep in sync with the storage-retention decision (locked 2026-08-10): full
// message text is retained for this many days, then trimmed.
const RETENTION_DAYS = 180;
const BATCH = 1000;

// Table/column identifiers below are compile-time constants (never user input);
// the only bound value is the cutoff timestamp ($1). No injection surface.
// Columns are camelCase in Postgres (Prisma maps tables via @@map but leaves
// column names as-is), so they must be double-quoted.
async function prune(
  table: string,
  setExpr: string,
  guardExpr: string,
  timeCol: string,
  cutoff: Date,
): Promise<number> {
  let total = 0;
  // Loop until a batch comes back short — that's the last of the aged rows.
  for (;;) {
    const affected: number = await prisma.$executeRawUnsafe(
      `WITH batch AS (
         SELECT ctid FROM ${table}
         WHERE "${timeCol}" < $1 AND ${guardExpr}
         LIMIT ${BATCH}
       )
       UPDATE ${table} t SET ${setExpr}
       FROM batch WHERE t.ctid = batch.ctid`,
      cutoff,
    );
    total += affected;
    if (affected < BATCH) break;
  }
  return total;
}

export async function GET(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

  try {
    const sentEmails = await prune(
      'sent_emails',
      '"body" = NULL',
      '"body" IS NOT NULL',
      'createdAt',
      cutoff,
    );
    const emailReplies = await prune(
      'email_replies',
      `"body" = ''`,
      `"body" <> ''`,
      'createdAt',
      cutoff,
    );
    // Only sent sequence emails carry an htmlBody worth trimming; unsent rows
    // (sentAt NULL) never match "sentAt" < cutoff.
    const sequenceEmails = await prune(
      'sequence_emails',
      '"htmlBody" = NULL',
      '"htmlBody" IS NOT NULL',
      'sentAt',
      cutoff,
    );

    const trimmed = sentEmails + emailReplies + sequenceEmails;
    console.log(
      `[Cron] prune-email-bodies: trimmed ${trimmed} rows older than ${RETENTION_DAYS}d ` +
        `(sent=${sentEmails}, replies=${emailReplies}, sequences=${sequenceEmails})`,
    );

    return NextResponse.json({
      success: true,
      retentionDays: RETENTION_DAYS,
      cutoff: cutoff.toISOString(),
      trimmed: { sentEmails, emailReplies, sequenceEmails, total: trimmed },
    });
  } catch (error: any) {
    console.error('[Cron] prune-email-bodies failed:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
