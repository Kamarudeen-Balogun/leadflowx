import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// GET /api/inbox/[id]/thread — full conversation context for one inbound reply:
// the focused reply's AI analysis, its lead, and the chronological thread of
// everything exchanged with that lead so a rep sees what was SENT, not just the
// reply.
//
// Outbound BODIES only exist for automated sequence emails
// (SequenceEmail.body/htmlBody). One-off manual + test sends are logged in
// SentEmail with subject + timestamp only (no body persisted), so they appear as
// subject-only markers rather than pretending we have their text.
//
// Org-scoped through the lead relation, exactly like the inbox GET/PATCH/DELETE.

const WINDOW_MS = 5 * 60 * 1000;

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const normSubject = (s: string | null) => (s || "").replace(/^re:\s*/i, "").trim().toLowerCase();

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const reply = await prisma.emailReply.findFirst({
    where: { id, lead: { organizationId: auth.organizationId } },
    include: {
      lead: { select: { id: true, name: true, email: true, company: true, pipelineStage: true, title: true } },
    },
  });
  if (!reply || !reply.lead) return NextResponse.json({ error: "Message not found" }, { status: 404 });

  const leadId = reply.lead.id;

  const [replies, sequenceEmails, sentEmails] = await Promise.all([
    prisma.emailReply.findMany({
      where: { leadId },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, subject: true, body: true, fromEmail: true, fromName: true, sentiment: true, summary: true, createdAt: true },
    }),
    prisma.sequenceEmail.findMany({
      where: { sequence: { leadId }, sentAt: { not: null } },
      orderBy: { sentAt: "asc" },
      take: 100,
      select: { id: true, subject: true, body: true, htmlBody: true, sentAt: true, step: true },
    }),
    prisma.sentEmail.findMany({
      where: { leadId },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, subject: true, body: true, toEmail: true, isTest: true, createdAt: true },
    }),
  ]);

  // Every send — sequence, manual, or test — also writes a SentEmail row. For
  // sequence sends we already have the richer SequenceEmail (with body), so drop
  // the matching SentEmail (same normalized subject within 5 min) to avoid
  // showing the same message twice. What survives is genuine one-off sends.
  const seqStamps = sequenceEmails.map((s) => ({ subj: normSubject(s.subject), t: (s.sentAt as Date).getTime() }));
  const isSequenceDup = (se: { subject: string | null; createdAt: Date }) => {
    const subj = normSubject(se.subject);
    const t = se.createdAt.getTime();
    return seqStamps.some((s) => s.subj === subj && Math.abs(s.t - t) < WINDOW_MS);
  };

  type ThreadMessage = {
    kind: "outbound" | "inbound";
    id: string;
    subject: string | null;
    body: string;
    at: string;
    source?: "sequence" | "manual" | "test";
    step?: number;
    bodyStored?: boolean;
    fromEmail?: string;
    fromName?: string | null;
    sentiment?: string | null;
    focused?: boolean;
  };

  const thread: ThreadMessage[] = [
    ...sequenceEmails.map((s): ThreadMessage => ({
      kind: "outbound",
      id: s.id,
      subject: s.subject,
      body: s.body || (s.htmlBody ? htmlToText(s.htmlBody) : ""),
      at: (s.sentAt as Date).toISOString(),
      source: "sequence",
      step: s.step,
      bodyStored: true,
    })),
    ...sentEmails
      .filter((se) => !isSequenceDup(se))
      .map((se): ThreadMessage => {
        // One-off/manual sends now archive their rendered body (HTML) on the
        // SentEmail row. Normalize it to text for the thread bubble. Older sends
        // (before body capture) have null → shown as a subject-only marker.
        const text = se.body ? htmlToText(se.body) : "";
        return {
          kind: "outbound",
          id: se.id,
          subject: se.subject,
          body: text,
          at: se.createdAt.toISOString(),
          source: se.isTest ? "test" : "manual",
          bodyStored: !!text,
        };
      }),
    ...replies.map((r): ThreadMessage => ({
      kind: "inbound",
      id: r.id,
      subject: r.subject,
      body: r.body,
      at: r.createdAt.toISOString(),
      fromEmail: r.fromEmail,
      fromName: r.fromName,
      sentiment: r.sentiment,
      // Bodies past the retention window are trimmed to '' by the prune cron.
      // Flag those so the thread shows the honest "text not available" note
      // rather than a silent empty bubble (the AI summary still survives).
      bodyStored: r.body.trim().length > 0,
      focused: r.id === reply.id,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  let keyPoints: string[] = [];
  try {
    const parsed = reply.keyPoints ? JSON.parse(reply.keyPoints) : [];
    if (Array.isArray(parsed)) keyPoints = parsed.filter((p): p is string => typeof p === "string");
  } catch {
    /* keyPoints stays [] if it wasn't valid JSON */
  }

  return NextResponse.json({
    lead: reply.lead,
    focus: {
      id: reply.id,
      sentiment: reply.sentiment,
      confidence: reply.confidence,
      summary: reply.summary,
      suggestedAction: reply.suggestedAction,
      urgency: reply.urgency,
      keyPoints,
    },
    thread,
  });
}
