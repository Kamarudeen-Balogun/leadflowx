import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { callAI } from "@/lib/ai-agent";
import { sendEmail } from "@/lib/email-sender";
import { getCachedSettings } from "@/lib/settings-cache";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // Verify lead belongs to org
  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({
    where: { leadId: id },
    include: { emails: { orderBy: { step: "asc" } } },
  });

  if (!sequence) return NextResponse.json([]);

  return NextResponse.json({
    id: sequence.id,
    status: sequence.status,
    sendMode: sequence.sendMode,
    templateStyle: sequence.templateStyle,
    intervalValue: sequence.intervalValue,
    intervalUnit: sequence.intervalUnit,
    emailAccountId: sequence.emailAccountId,
    senderName: sequence.senderName,
    senderTitle: sequence.senderTitle,
    senderCompany: sequence.senderCompany,
    emails: sequence.emails.map((e: any) => ({
      id: e.id,
      step: e.step,
      subject: e.subject,
      body: e.body,
      htmlBody: e.htmlBody,
      status: e.status,
      intervalValue: e.intervalValue,
      intervalUnit: e.intervalUnit,
      scheduledAt: e.scheduledAt?.toISOString(),
      sentAt: e.sentAt?.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const existing = await prisma.emailSequence.findFirst({ where: { leadId: id } });
  if (existing) return NextResponse.json({ error: "Sequence already exists", sequenceId: existing.id }, { status: 409 });

  // Fetch sender info from settings and user profile
  const settingsMap = await getCachedSettings(auth.organizationId);

  // Get user profile for better fallbacks
  const supabase = await createClient();
  const { data: userProfile } = await supabase
    .from('users')
    .select('name, role')
    .eq('id', auth.userId)
    .single();

  const {
    templateStyle = "professional",
    intervalValue = 5,
    intervalUnit = "minutes",
    emailAccountId,
    senderName = settingsMap.senderName || userProfile?.name || auth.userName || 'User',
    senderTitle = settingsMap.senderTitle || userProfile?.role || 'Sales Representative',
    senderCompany = settingsMap.senderCompany || auth.organizationName || 'Company',
    useAI = true,
    customEmails,
  } = body;

  let emailsData: Array<{ step: number; subject: string; body: string }>;

  if (useAI && !customEmails) {
    emailsData = await generateAISequence(lead, { senderName, senderTitle, senderCompany });
  } else if (customEmails && Array.isArray(customEmails)) {
    emailsData = customEmails.map((e: any, i: number) => ({
      step: i + 1,
      subject: e.subject || `Follow-up ${i + 1}`,
      body: e.body || "",
    }));
  } else {
    emailsData = [
      { step: 1, subject: `Quick idea for ${lead.company}`, body: `Hi ${lead.name},\n\nI came across ${lead.company} and was impressed by what your team is building.\n\nBest,\n${senderName}` },
      { step: 2, subject: `Re: Quick idea for ${lead.company}`, body: `Hi ${lead.name},\n\nFollowing up on my earlier note.\n\nBest,\n${senderName}` },
      { step: 3, subject: `Last note from me`, body: `Hi ${lead.name},\n\nI don't want to fill your inbox, so this will be my last note.\n\nBest,\n${senderName}` },
    ];
  }

  const intervalMs = getIntervalMs(intervalValue, intervalUnit);
  const now = new Date();

  const sequence = await prisma.emailSequence.create({
    data: {
      leadId: id,
      status: "draft",
      templateStyle,
      intervalValue,
      intervalUnit,
      emailAccountId,
      senderName,
      senderTitle,
      senderCompany,
      organizationId: auth.organizationId,
      emails: {
        create: emailsData.map((e, i) => ({
          step: e.step,
          subject: e.subject,
          body: e.body,
          status: "draft",
          intervalValue: i === 0 ? 0 : intervalValue,
          intervalUnit: i === 0 ? intervalUnit : intervalUnit,
          scheduledAt: new Date(now.getTime() + i * intervalMs),
        })),
      },
    },
    include: { emails: { orderBy: { step: "asc" } } },
  });

  return NextResponse.json({
    id: sequence.id,
    status: sequence.status,
    sendMode: sequence.sendMode,
    templateStyle: sequence.templateStyle,
    intervalValue: sequence.intervalValue,
    intervalUnit: sequence.intervalUnit,
    emails: sequence.emails.map((e: any) => ({
      id: e.id, step: e.step, subject: e.subject, body: e.body, status: e.status,
      intervalValue: e.intervalValue, intervalUnit: e.intervalUnit, scheduledAt: e.scheduledAt?.toISOString(),
    })),
  });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  // Verify lead belongs to org
  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({ where: { leadId: id } });
  if (!sequence) return NextResponse.json({ error: "No sequence found" }, { status: 404 });

  // Update sequence settings
  if (body.templateStyle || body.intervalValue || body.intervalUnit || body.emailAccountId || body.senderName || body.sendMode) {
    await prisma.emailSequence.update({
      where: { id: sequence.id },
      data: {
        ...(body.templateStyle && { templateStyle: body.templateStyle }),
        ...(body.intervalValue !== undefined && { intervalValue: body.intervalValue }),
        ...(body.intervalUnit && { intervalUnit: body.intervalUnit }),
        ...(body.emailAccountId !== undefined && { emailAccountId: body.emailAccountId }),
        ...(body.senderName && { senderName: body.senderName }),
        ...(body.senderTitle && { senderTitle: body.senderTitle }),
        ...(body.senderCompany && { senderCompany: body.senderCompany }),
        ...(body.sendMode && { sendMode: body.sendMode }),
      },
    });
  }

  // Update individual email. Scope the update to THIS lead's sequence so a
  // caller can't pass another org's sequenceEmail id and overwrite it — the
  // parent lead/sequence was already org-verified above.
  if (body.emailId && body.updates) {
    await prisma.sequenceEmail.updateMany({
      where: { id: body.emailId, sequenceId: sequence.id },
      data: {
        ...(body.updates.subject !== undefined && { subject: body.updates.subject }),
        ...(body.updates.body !== undefined && { body: body.updates.body }),
      },
    });
  }

  // Activate sequence
  if (body.action === "activate") {
    // Idempotency guard. If it's already active (or finished), do NOT re-activate
    // or re-send the first email — just return the current state flagged so the
    // client can close the modal and refresh instead of retrying. This is what
    // stops a double-click / retry-after-timeout from sending step 1 twice.
    if (sequence.status === "active" || sequence.status === "completed") {
      const current = await prisma.emailSequence.findUnique({
        where: { id: sequence.id },
        include: { emails: { orderBy: { step: "asc" } } },
      });
      return NextResponse.json({
        alreadyActive: true,
        id: current!.id,
        status: current!.status,
        templateStyle: current!.templateStyle,
        intervalValue: current!.intervalValue,
        intervalUnit: current!.intervalUnit,
        emailAccountId: current!.emailAccountId,
        senderName: current!.senderName,
        senderTitle: current!.senderTitle,
        senderCompany: current!.senderCompany,
        emails: current!.emails.map((e: any) => ({
          id: e.id, step: e.step, subject: e.subject, body: e.body, htmlBody: e.htmlBody,
          status: e.status, intervalValue: e.intervalValue, intervalUnit: e.intervalUnit,
          scheduledAt: e.scheduledAt?.toISOString(), sentAt: e.sentAt?.toISOString(),
        })),
      });
    }

    const sendMode = body.sendMode || sequence.sendMode || "automated";

    await prisma.emailSequence.update({
      where: { id: sequence.id },
      data: { status: "active", sendMode },
    });

    const firstEmail = await prisma.sequenceEmail.findFirst({
      where: { sequenceId: sequence.id, step: 1 },
    });

    if (firstEmail && sendMode === "automated") {
      // Atomically claim step 1 before sending so a concurrent retry can't send
      // it twice. Only the caller that flips draft/ready -> "sending" delivers.
      const claim = await prisma.sequenceEmail.updateMany({
        where: { id: firstEmail.id, status: { in: ["draft", "ready"] } },
        data: { status: "sending" },
      });
      if (claim.count === 1) {
        const htmlBody = firstEmail.htmlBody || `<p>${firstEmail.body.replace(/\n/g, "<br>")}</p>`;
        const result = await sendEmail({
          to: lead.email,
          subject: firstEmail.subject,
          html: htmlBody,
          accountId: sequence.emailAccountId || undefined,
          leadId: lead.id,
          sequenceId: sequence.id,
          sequenceEmailId: firstEmail.id,
          senderName: sequence.senderName || undefined,
          senderTitle: sequence.senderTitle || undefined,
          senderCompany: sequence.senderCompany || undefined,
          templateStyle: sequence.templateStyle || 'professional',
        });

        if (result.success) {
          await prisma.sequenceEmail.update({ where: { id: firstEmail.id }, data: { status: "sent", sentAt: new Date() } });
          const nextEmail = await prisma.sequenceEmail.findFirst({ where: { sequenceId: sequence.id, step: 2, status: "draft" } });
          if (nextEmail) {
            const intervalMs = getIntervalMs(nextEmail.intervalValue || sequence.intervalValue, nextEmail.intervalUnit || sequence.intervalUnit);
            await prisma.sequenceEmail.update({ where: { id: nextEmail.id }, data: { status: "ready", scheduledAt: new Date(Date.now() + intervalMs) } });
          }
        } else {
          await prisma.sequenceEmail.update({ where: { id: firstEmail.id }, data: { status: "failed" } });
        }
      }
      // claim.count === 0 → already sent/claimed by another request; skip.
    } else if (firstEmail) {
      // Manual mode: mark ready (guarded so we never clobber an already-sent one).
      await prisma.sequenceEmail.updateMany({ where: { id: firstEmail.id, status: "draft" }, data: { status: "ready" } });
    }
  }

  // Send specific email (manual send — actually delivers via SMTP)
  if (body.action === "send" && body.emailId) {
    const email = await prisma.sequenceEmail.findUnique({ where: { id: body.emailId } });
    const seq = email ? await prisma.emailSequence.findUnique({ where: { id: email.sequenceId } }) : null;

    // Scope to THIS org's sequence for this lead, and only send if not already
    // sent. The atomic claim (draft/ready -> sending) blocks a double "send".
    if (email && seq && seq.organizationId === auth.organizationId && seq.leadId === id) {
      const claim = await prisma.sequenceEmail.updateMany({
        where: { id: email.id, status: { in: ["draft", "ready"] } },
        data: { status: "sending" },
      });
      if (claim.count === 1) {
        const htmlBody = email.htmlBody || `<p>${email.body.replace(/\n/g, "<br>")}</p>`;
        const result = await sendEmail({
          to: lead.email,
          subject: email.subject,
          html: htmlBody,
          accountId: seq.emailAccountId || undefined,
          leadId: lead.id,
          sequenceId: seq.id,
          sequenceEmailId: email.id,
          senderName: seq.senderName || undefined,
          senderTitle: seq.senderTitle || undefined,
          senderCompany: seq.senderCompany || undefined,
          templateStyle: seq.templateStyle || 'professional',
        });

        if (result.success) {
          await prisma.sequenceEmail.update({ where: { id: email.id }, data: { status: "sent", sentAt: new Date() } });
          if (seq.sendMode === "automated") {
            const nextEmail = await prisma.sequenceEmail.findFirst({ where: { sequenceId: seq.id, step: { gt: email.step }, status: "draft" }, orderBy: { step: "asc" } });
            if (nextEmail) {
              const intervalMs = getIntervalMs(nextEmail.intervalValue || seq.intervalValue, nextEmail.intervalUnit || seq.intervalUnit);
              await prisma.sequenceEmail.update({ where: { id: nextEmail.id }, data: { status: "ready", scheduledAt: new Date(Date.now() + intervalMs) } });
            } else {
              await prisma.emailSequence.update({ where: { id: seq.id }, data: { status: "completed" } });
            }
          }
        } else {
          await prisma.sequenceEmail.update({ where: { id: email.id }, data: { status: "failed" } });
        }
      }
    }
  }

  // Retry failed email
  if (body.action === "retry" && body.emailId) {
    const email = await prisma.sequenceEmail.findUnique({ where: { id: body.emailId } });
    const seq = email ? await prisma.emailSequence.findUnique({ where: { id: email.sequenceId } }) : null;

    if (email && seq && seq.organizationId === auth.organizationId && seq.leadId === id) {
      // Atomically claim the failed email so two retries can't both send it.
      const claim = await prisma.sequenceEmail.updateMany({
        where: { id: email.id, status: "failed" },
        data: { status: "sending" },
      });
      if (claim.count === 1) {
        const htmlBody = email.htmlBody || `<p>${email.body.replace(/\n/g, "<br>")}</p>`;
        const result = await sendEmail({
          to: lead.email,
          subject: email.subject,
          html: htmlBody,
          accountId: seq.emailAccountId || undefined,
          leadId: lead.id,
          sequenceId: seq.id,
          sequenceEmailId: email.id,
          senderName: seq.senderName || undefined,
          senderTitle: seq.senderTitle || undefined,
          senderCompany: seq.senderCompany || undefined,
          templateStyle: seq.templateStyle || 'professional',
        });

        if (result.success) {
          await prisma.sequenceEmail.update({ where: { id: email.id }, data: { status: "sent", sentAt: new Date() } });
          if (seq.sendMode === "automated") {
            const nextEmail = await prisma.sequenceEmail.findFirst({ where: { sequenceId: seq.id, step: { gt: email.step }, status: "draft" }, orderBy: { step: "asc" } });
            if (nextEmail) {
              const intervalMs = getIntervalMs(nextEmail.intervalValue || seq.intervalValue, nextEmail.intervalUnit || seq.intervalUnit);
              await prisma.sequenceEmail.update({ where: { id: nextEmail.id }, data: { status: "ready", scheduledAt: new Date(Date.now() + intervalMs) } });
            } else {
              await prisma.emailSequence.update({ where: { id: seq.id }, data: { status: "completed" } });
            }
          }
        } else {
          await prisma.sequenceEmail.update({ where: { id: email.id }, data: { status: "failed" } });
        }
      }
    }
  }

  // Cancel sequence
  if (body.action === "cancel") {
    await prisma.emailSequence.update({
      where: { id: sequence.id },
      data: { status: "cancelled" },
    });
    await prisma.sequenceEmail.updateMany({
      where: { sequenceId: sequence.id, status: { in: ["draft", "ready"] } },
      data: { status: "cancelled" },
    });
  }

  // Regenerate with AI
  if (body.action === "regenerate") {
    if (lead) {
      const aiEmails = await generateAISequence(lead, {
        senderName: sequence.senderName || "User",
        senderTitle: sequence.senderTitle || "Sales Representative",
        senderCompany: sequence.senderCompany || "Company",
      });

      await prisma.sequenceEmail.deleteMany({ where: { sequenceId: sequence.id } });

      const intervalMs = getIntervalMs(sequence.intervalValue, sequence.intervalUnit);
      const now = new Date();

      for (const e of aiEmails) {
        await prisma.sequenceEmail.create({
          data: {
            sequenceId: sequence.id,
            step: e.step,
            subject: e.subject,
            body: e.body,
            status: "draft",
            intervalValue: e.step === 1 ? 0 : sequence.intervalValue,
            intervalUnit: sequence.intervalUnit,
            scheduledAt: new Date(now.getTime() + (e.step - 1) * intervalMs),
          },
        });
      }
    }
  }

  const updated = await prisma.emailSequence.findUnique({
    where: { id: sequence.id },
    include: { emails: { orderBy: { step: "asc" } } },
  });

  return NextResponse.json({
    id: updated!.id,
    status: updated!.status,
    templateStyle: updated!.templateStyle,
    intervalValue: updated!.intervalValue,
    intervalUnit: updated!.intervalUnit,
    emailAccountId: updated!.emailAccountId,
    senderName: updated!.senderName,
    senderTitle: updated!.senderTitle,
    senderCompany: updated!.senderCompany,
    emails: updated!.emails.map((e: any) => ({
      id: e.id, step: e.step, subject: e.subject, body: e.body, htmlBody: e.htmlBody,
      status: e.status, intervalValue: e.intervalValue, intervalUnit: e.intervalUnit,
      scheduledAt: e.scheduledAt?.toISOString(), sentAt: e.sentAt?.toISOString(),
    })),
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // Verify lead belongs to org
  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({ where: { leadId: id } });
  if (!sequence) return NextResponse.json({ error: "No sequence found" }, { status: 404 });

  await prisma.emailSequence.delete({ where: { id: sequence.id } });
  return NextResponse.json({ deleted: true });
}

function getIntervalMs(value: number, unit: string): number {
  switch (unit) {
    case "minutes": return value * 60 * 1000;
    case "hours": return value * 60 * 60 * 1000;
    case "days": return value * 24 * 60 * 60 * 1000;
    default: return value * 24 * 60 * 60 * 1000;
  }
}

async function generateAISequence(
  lead: any,
  sender: { senderName: string; senderTitle: string; senderCompany: string }
): Promise<Array<{ step: number; subject: string; body: string }>> {
  const context = lead.aiContextSummary || `Lead from ${lead.company || "unknown company"}. Source: ${lead.source}.`;
  const signals = lead.aiSignals ? (typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : lead.aiSignals) : [];

  const result = await callAI([
    {
      role: "system",
      content: `You are an expert B2B sales email writer. Write a 3-email outreach sequence for a lead.

Rules:
- Email 1: Professional intro, reference something specific about their company/role, clear low-pressure CTA
- Email 2: Follow-up 2 days later, add value (insight, case study reference), softer CTA
- Email 3: Final note 4 days later, respectful close, leave door open for future contact
- Each email builds on the previous one
- Subject lines are specific and under 50 chars
- Keep emails concise (3-4 short paragraphs max)
- Sign off as ${sender.senderName}, ${sender.senderTitle} at ${sender.senderCompany}

Respond in valid JSON:
{"emails": [{"step": 1, "subject": "...", "body": "..."}, {"step": 2, "subject": "...", "body": "..."}, {"step": 3, "subject": "...", "body": "..."}]}`,
    },
    {
      role: "user",
      content: `Write a 3-email sequence for:
Name: ${lead.name}
Title: ${lead.title || "Unknown"}
Company: ${lead.company || "Unknown"}
Context: ${context}
Signals: ${signals.join(", ") || "None"}`,
    },
  ]);

  try {
    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return parsed.emails || [];
  } catch {
    return [
      { step: 1, subject: `Quick idea for ${lead.company}`, body: `Hi ${lead.name},\n\nI came across ${lead.company} and was impressed. Would love to connect.\n\nBest,\n${sender.senderName}` },
      { step: 2, subject: `Following up`, body: `Hi ${lead.name},\n\nWanted to follow up on my earlier note.\n\nBest,\n${sender.senderName}` },
      { step: 3, subject: `Last note`, body: `Hi ${lead.name},\n\nI don't want to fill your inbox. Wishing you and the team all the best.\n\nBest,\n${sender.senderName}` },
    ];
  }
}
