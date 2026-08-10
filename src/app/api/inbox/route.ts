import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// ─── Lead Message Inbox API ───────────────────────────────────────────────────
// GET /api/inbox — list ALL inbound lead replies (EmailReply rows) for the
// caller's organization in one place. Org-scoped through the lead relation
// (EmailReply has no organizationId column; leadId → Lead.organizationId).
// This is a normal signed-in path (NOT admin-only) — same access level as
// /email-setup. Sentiment/summary are already computed at ingestion
// (src/lib/email-listener.ts); the inbox only reads them.

// User-assignable categories. Anything else is rejected so a tampered client
// can't invent labels the inbox UI won't group. Shared with the [id] route.
export const INBOX_CATEGORIES = ["lead", "question", "spam", "follow_up", "other"] as const;
export const INBOX_CATEGORY_SET = new Set<string>(INBOX_CATEGORIES);

// The sentiment vocabulary produced by the analyzer (src/app/api/email-replies
// + src/lib/email-listener). Used only to validate the filter param.
export const INBOX_SENTIMENTS = [
  "positive",
  "negative",
  "neutral",
  "interested",
  "not_interested",
  "busy",
  "asking_questions",
] as const;
const SENTIMENT_SET = new Set<string>(INBOX_SENTIMENTS);

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const p = request.nextUrl.searchParams;

  // Org scope is enforced through the lead relation on every query below.
  const where: Record<string, unknown> = { lead: { organizationId: auth.organizationId } };

  if (p.get("unread") === "1") where.readAt = null;

  const category = p.get("category");
  if (category && INBOX_CATEGORY_SET.has(category)) where.category = category;

  const sentiment = p.get("sentiment");
  if (sentiment && SENTIMENT_SET.has(sentiment)) where.sentiment = sentiment;

  const q = (p.get("q") || "").trim().slice(0, 200);
  if (q) {
    where.OR = [
      { fromEmail: { contains: q, mode: "insensitive" } },
      { fromName: { contains: q, mode: "insensitive" } },
      { subject: { contains: q, mode: "insensitive" } },
      { body: { contains: q, mode: "insensitive" } },
    ];
  }

  const [items, unreadCount] = await Promise.all([
    prisma.emailReply.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        lead: {
          select: { id: true, name: true, email: true, company: true, pipelineStage: true },
        },
      },
    }),
    prisma.emailReply.count({
      where: { lead: { organizationId: auth.organizationId }, readAt: null },
    }),
  ]);

  return NextResponse.json({
    items,
    unreadCount,
    categories: INBOX_CATEGORIES,
    sentiments: INBOX_SENTIMENTS,
  });
}
