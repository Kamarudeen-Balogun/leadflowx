import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { suggestNextAction } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { checkRateLimit } from "@/lib/sanitize";

// POST /api/leads/[id]/next-action — AI suggestion for the single best next
// action to take with this lead, given stage, score, recent reply, and activity.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!checkRateLimit(`next_action_${auth.userId}`, 30, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const lastReply = await prisma.emailReply.findFirst({
    where: { leadId: lead.id },
    orderBy: { createdAt: "desc" },
    select: { body: true, sentiment: true, createdAt: true },
  });

  // Days since the most relevant activity signal (last reply, else last active).
  const lastSignal = lastReply?.createdAt || lead.lastActive || lead.updatedAt;
  const daysSinceLastActivity = lastSignal
    ? Math.floor((Date.now() - new Date(lastSignal).getTime()) / (24 * 60 * 60_000))
    : null;

  try {
    const result = await suggestNextAction({
      lead: {
        name: lead.name,
        email: lead.email,
        company: lead.company || "",
        title: lead.title || undefined,
        industry: lead.industry || undefined,
        notes: lead.aiContextSummary || lead.notes || undefined,
        pipelineStage: lead.pipelineStage,
        intentScore: lead.intentScore,
      },
      lastReply: lastReply
        ? { body: lastReply.body, sentiment: lastReply.sentiment, createdAt: lastReply.createdAt.toISOString() }
        : null,
      hasOpenDraft: Boolean(lead.outreachBody),
      daysSinceLastActivity,
    }, auth.organizationId);

    return NextResponse.json({ success: true, action: result.action, reason: result.reason });
  } catch (error) {
    console.error("[leads/next-action] failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: friendlyAiError(error) }, { status: 502 });
  }
}
