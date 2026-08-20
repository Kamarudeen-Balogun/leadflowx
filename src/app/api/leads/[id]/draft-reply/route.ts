import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { draftReply } from "@/lib/ai-agent";
import { friendlyAiError } from "@/lib/ai/errors";
import { checkRateLimit, sanitizeString } from "@/lib/sanitize";

// POST /api/leads/[id]/draft-reply — AI-draft a reply to an inbound message from
// this lead. Body may carry an explicit `message`/`subject` (e.g. the reply the
// rep is looking at); otherwise the lead's most recent EmailReply is used.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!checkRateLimit(`draft_reply_${auth.userId}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  let inboundMessage = typeof body.message === "string" ? sanitizeString(body.message).slice(0, 4000) : "";
  let inboundSubject = typeof body.subject === "string" ? sanitizeString(body.subject).slice(0, 200) : "";

  // Fall back to the latest reply on file if the caller didn't pass a message.
  if (!inboundMessage) {
    const lastReply = await prisma.emailReply.findFirst({
      where: { leadId: lead.id },
      orderBy: { createdAt: "desc" },
      select: { body: true, subject: true },
    });
    if (!lastReply) {
      return NextResponse.json(
        { error: "No inbound message to reply to yet." },
        { status: 400 },
      );
    }
    inboundMessage = lastReply.body.slice(0, 4000);
    inboundSubject = inboundSubject || lastReply.subject || "";
  }

  try {
    const result = await draftReply({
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
      inboundMessage,
      inboundSubject: inboundSubject || undefined,
      senderName: typeof body.senderName === "string" ? body.senderName : undefined,
      senderTitle: typeof body.senderTitle === "string" ? body.senderTitle : undefined,
      senderCompany: typeof body.senderCompany === "string" ? body.senderCompany : undefined,
    }, auth.organizationId);

    return NextResponse.json({ success: true, subject: result.subject, body: result.body });
  } catch (error) {
    console.error("[leads/draft-reply] failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: friendlyAiError(error) }, { status: 502 });
  }
}
