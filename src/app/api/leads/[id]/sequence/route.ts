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

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({
    where: { leadId: id },
    include: { emails: { orderBy: { step: "asc" } } },
  });

  if (!sequence) return NextResponse.json([]);

  return NextResponse.json(formatSequence(sequence));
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

  const settingsMap = await getCachedSettings(auth.organizationId);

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
    stepCount = 5,
    businessHoursOnly = false,
    timezone = "UTC",
  } = body;

  const emailCount = Math.max(2, Math.min(stepCount, 10));

  let emailsData: Array<{ step: number; subject: string; body: string }>;

  if (useAI && !customEmails) {
    emailsData = await generateAISequence(lead, { senderName, senderTitle, senderCompany }, emailCount);
  } else if (customEmails && Array.isArray(customEmails)) {
    emailsData = customEmails.map((e: any, i: number) => ({
      step: i + 1,
      subject: e.subject || `Follow-up ${i + 1}`,
      body: e.body || "",
    }));
  } else {
    emailsData = generateFallbackEmails(lead, senderName, emailCount);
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
      businessHoursOnly,
      timezone,
      organizationId: auth.organizationId,
      emails: {
        create: emailsData.map((e, i) => ({
          step: e.step,
          subject: e.subject,
          body: e.body,
          status: "draft",
          intervalValue: i === 0 ? 0 : intervalValue,
          intervalUnit,
          scheduledAt: new Date(now.getTime() + i * intervalMs),
        })),
      },
    },
    include: { emails: { orderBy: { step: "asc" } } },
  });

  return NextResponse.json(formatSequence(sequence));
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({
    where: { leadId: id },
    include: { emails: { orderBy: { step: "asc" } } },
  });
  if (!sequence) return NextResponse.json({ error: "No sequence found" }, { status: 404 });

  // Update sequence settings
  if (body.templateStyle || body.intervalValue || body.intervalUnit || body.emailAccountId || body.senderName || body.sendMode || body.businessHoursOnly !== undefined || body.timezone) {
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
        ...(body.businessHoursOnly !== undefined && { businessHoursOnly: body.businessHoursOnly }),
        ...(body.timezone && { timezone: body.timezone }),
      },
    });
  }

  // Update individual email
  if (body.emailId && body.updates) {
    await prisma.sequenceEmail.updateMany({
      where: { id: body.emailId, sequenceId: sequence.id },
      data: {
        ...(body.updates.subject !== undefined && { subject: body.updates.subject }),
        ...(body.updates.body !== undefined && { body: body.updates.body }),
        ...(body.updates.conditionType !== undefined && { conditionType: body.updates.conditionType || null }),
        ...(body.updates.conditionParentStep !== undefined && { conditionParentStep: body.updates.conditionParentStep || null }),
        ...(body.updates.intervalValue !== undefined && { intervalValue: body.updates.intervalValue }),
        ...(body.updates.intervalUnit !== undefined && { intervalUnit: body.updates.intervalUnit }),
      },
    });
  }

  // Add a new step
  if (body.action === "addStep") {
    const maxStep = Math.max(...sequence.emails.map((e: any) => e.step), 0);
    const newStep = maxStep + 1;
    if (newStep > 10) {
      return NextResponse.json({ error: "Maximum 10 steps allowed" }, { status: 400 });
    }
    await prisma.sequenceEmail.create({
      data: {
        sequenceId: sequence.id,
        step: newStep,
        subject: body.subject || `Follow-up ${newStep}`,
        body: body.body || `Hi ${lead.name},\n\nJust following up on my previous message.\n\nBest,\n${sequence.senderName || 'User'}`,
        status: "draft",
        intervalValue: body.intervalValue || sequence.intervalValue,
        intervalUnit: body.intervalUnit || sequence.intervalUnit,
        conditionType: body.conditionType || null,
        conditionParentStep: body.conditionParentStep || null,
      },
    });
  }

  // Add an A/B variant for a step
  if (body.action === "addVariant" && body.emailId) {
    const parentEmail = await prisma.sequenceEmail.findFirst({
      where: { id: body.emailId, sequenceId: sequence.id },
    });
    if (parentEmail) {
      await prisma.sequenceEmail.create({
        data: {
          sequenceId: sequence.id,
          step: parentEmail.step,
          subject: body.subject || `${parentEmail.subject} (B)`,
          body: body.body || parentEmail.body,
          status: "draft",
          intervalValue: parentEmail.intervalValue,
          intervalUnit: parentEmail.intervalUnit,
          variantOf: parentEmail.id,
          sendWeight: body.sendWeight || 50,
        },
      });
      // Update parent weight to 50 if it was 100
      if (parentEmail.sendWeight === 100) {
        await prisma.sequenceEmail.update({
          where: { id: parentEmail.id },
          data: { sendWeight: 50 },
        });
      }
    }
  }

  // Remove a step
  if (body.action === "removeStep" && body.emailId) {
    const email = await prisma.sequenceEmail.findFirst({
      where: { id: body.emailId, sequenceId: sequence.id, status: { in: ["draft", "ready"] } },
    });
    if (email) {
      // Also delete any B variants
      await prisma.sequenceEmail.deleteMany({
        where: { variantOf: email.id },
      });
      await prisma.sequenceEmail.delete({ where: { id: email.id } });
      // Re-number remaining steps
      const remaining = await prisma.sequenceEmail.findMany({
        where: { sequenceId: sequence.id, variantOf: null },
        orderBy: { step: "asc" },
      });
      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].step !== i + 1) {
          await prisma.sequenceEmail.update({
            where: { id: remaining[i].id },
            data: { step: i + 1 },
          });
        }
      }
    }
  }

  // Activate sequence
  if (body.action === "activate") {
    if (sequence.status === "active" || sequence.status === "completed") {
      const current = await prisma.emailSequence.findUnique({
        where: { id: sequence.id },
        include: { emails: { orderBy: { step: "asc" } } },
      });
      return NextResponse.json({ alreadyActive: true, ...formatSequence(current!) });
    }

    const sendMode = body.sendMode || sequence.sendMode || "automated";

    await prisma.emailSequence.update({
      where: { id: sequence.id },
      data: { status: "active", sendMode },
    });

    const firstEmail = await prisma.sequenceEmail.findFirst({
      where: { sequenceId: sequence.id, step: 1, variantOf: null },
    });

    if (firstEmail && sendMode === "automated") {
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
          const nextEmail = await prisma.sequenceEmail.findFirst({
            where: { sequenceId: sequence.id, step: 2, status: "draft", variantOf: null },
            orderBy: { step: "asc" },
          });
          if (nextEmail) {
            const intervalMs = getIntervalMs(nextEmail.intervalValue || sequence.intervalValue, nextEmail.intervalUnit || sequence.intervalUnit);
            await prisma.sequenceEmail.update({ where: { id: nextEmail.id }, data: { status: "ready", scheduledAt: new Date(Date.now() + intervalMs) } });
          }
        } else {
          await prisma.sequenceEmail.update({ where: { id: firstEmail.id }, data: { status: "failed" } });
        }
      }
    } else if (firstEmail) {
      await prisma.sequenceEmail.updateMany({ where: { id: firstEmail.id, status: "draft" }, data: { status: "ready" } });
    }
  }

  // Send specific email (manual mode)
  if (body.action === "send" && body.emailId) {
    const email = await prisma.sequenceEmail.findUnique({ where: { id: body.emailId } });
    const seq = email ? await prisma.emailSequence.findUnique({ where: { id: email.sequenceId } }) : null;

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
            const nextEmail = await prisma.sequenceEmail.findFirst({
              where: { sequenceId: seq.id, step: { gt: email.step }, status: "draft", variantOf: null },
              orderBy: { step: "asc" },
            });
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
            const nextEmail = await prisma.sequenceEmail.findFirst({
              where: { sequenceId: seq.id, step: { gt: email.step }, status: "draft", variantOf: null },
              orderBy: { step: "asc" },
            });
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
      const emailCount = body.stepCount || sequence.emails.filter((e: any) => !e.variantOf).length || 5;
      const aiEmails = await generateAISequence(lead, {
        senderName: sequence.senderName || "User",
        senderTitle: sequence.senderTitle || "Sales Representative",
        senderCompany: sequence.senderCompany || "Company",
      }, emailCount);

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

  return NextResponse.json(formatSequence(updated!));
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const lead = await prisma.lead.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const sequence = await prisma.emailSequence.findFirst({ where: { leadId: id } });
  if (!sequence) return NextResponse.json({ error: "No sequence found" }, { status: 404 });

  await prisma.emailSequence.delete({ where: { id: sequence.id } });
  return NextResponse.json({ deleted: true });
}

function formatSequence(seq: any) {
  return {
    id: seq.id,
    status: seq.status,
    sendMode: seq.sendMode,
    templateStyle: seq.templateStyle,
    intervalValue: seq.intervalValue,
    intervalUnit: seq.intervalUnit,
    emailAccountId: seq.emailAccountId,
    senderName: seq.senderName,
    senderTitle: seq.senderTitle,
    senderCompany: seq.senderCompany,
    businessHoursOnly: seq.businessHoursOnly,
    timezone: seq.timezone,
    emails: seq.emails.map((e: any) => ({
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
      conditionType: e.conditionType,
      conditionParentStep: e.conditionParentStep,
      variantOf: e.variantOf,
      sendWeight: e.sendWeight,
    })),
  };
}

function getIntervalMs(value: number, unit: string): number {
  switch (unit) {
    case "minutes": return value * 60 * 1000;
    case "hours": return value * 60 * 60 * 1000;
    case "days": return value * 24 * 60 * 60 * 1000;
    default: return value * 24 * 60 * 60 * 1000;
  }
}

function generateFallbackEmails(lead: any, senderName: string, count: number) {
  const emails = [];
  emails.push({ step: 1, subject: `Quick idea for ${lead.company || 'your team'}`, body: `Hi ${lead.name},\n\nI came across ${lead.company || 'your company'} and was impressed by what your team is building.\n\nBest,\n${senderName}` });
  if (count >= 2) {
    emails.push({ step: 2, subject: `Re: Quick idea for ${lead.company || 'your team'}`, body: `Hi ${lead.name},\n\nFollowing up on my earlier note.\n\nBest,\n${senderName}` });
  }
  for (let i = 3; i <= count; i++) {
    if (i === count) {
      emails.push({ step: i, subject: `Last note from me`, body: `Hi ${lead.name},\n\nI don't want to fill your inbox, so this will be my last note.\n\nBest,\n${senderName}` });
    } else {
      emails.push({ step: i, subject: `Follow-up ${i - 1}`, body: `Hi ${lead.name},\n\nJust wanted to circle back on my previous message.\n\nBest,\n${senderName}` });
    }
  }
  return emails;
}

async function generateAISequence(
  lead: any,
  sender: { senderName: string; senderTitle: string; senderCompany: string },
  emailCount: number,
): Promise<Array<{ step: number; subject: string; body: string }>> {
  const context = lead.aiContextSummary || `Lead from ${lead.company || "unknown company"}. Source: ${lead.source}.`;
  const signals = lead.aiSignals ? (typeof lead.aiSignals === "string" ? JSON.parse(lead.aiSignals) : lead.aiSignals) : [];

  const result = await callAI([
    {
      role: "system",
      content: `You are an expert B2B sales email writer. Write a ${emailCount}-email outreach sequence for a lead.

Rules:
- Email 1: Professional intro, reference something specific about their company/role, clear low-pressure CTA
- Middle emails: Add value (insights, case study references), follow up naturally, softer CTAs
- Final email: Respectful close, leave door open for future contact
- Each email builds on the previous one
- Subject lines are specific and under 50 chars
- Keep emails concise (3-4 short paragraphs max)
- Sign off as ${sender.senderName}, ${sender.senderTitle} at ${sender.senderCompany}

Respond in valid JSON:
{"emails": [{"step": 1, "subject": "...", "body": "..."}, ...]}
Generate exactly ${emailCount} emails with steps numbered 1 through ${emailCount}.`,
    },
    {
      role: "user",
      content: `Write a ${emailCount}-email sequence for:
Name: ${lead.name}
Title: ${lead.title || "Unknown"}
Company: ${lead.company || "Unknown"}
Context: ${context}
Signals: ${signals.join(", ") || "None"}`,
    },
  ], { organizationId: lead.organizationId });

  try {
    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return parsed.emails || [];
  } catch {
    return generateFallbackEmails(lead, sender.senderName, emailCount);
  }
}
