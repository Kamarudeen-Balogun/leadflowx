import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Handle unsubscribe requests
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { email, leadId, reason } = body;

  if (!email) return NextResponse.json({ error: "email is required" }, { status: 400 });

  // Check if already unsubscribed
  const existing = await prisma.unsubscribe.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ status: "already_unsubscribed", email });
  }

  // Create unsubscribe record
  await prisma.unsubscribe.create({
    data: {
      email,
      leadId: leadId || null,
      reason: reason || null,
    },
  });

  // Update lead if leadId provided
  if (leadId) {
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        unsubscribed: true,
        unsubscribedAt: new Date(),
      },
    });

    // Cancel any active email sequences for this lead
    await prisma.emailSequence.updateMany({
      where: { leadId, status: "active" },
      data: { status: "cancelled" },
    });

    await prisma.sequenceEmail.updateMany({
      where: {
        sequence: { leadId },
        status: { in: ["draft", "ready", "scheduled"] },
      },
      data: { status: "cancelled" },
    });
  }

  // Also mark any lead with matching email as unsubscribed
  const leadWithEmail = await prisma.lead.findUnique({ where: { email } });
  if (leadWithEmail && !leadWithEmail.unsubscribed) {
    await prisma.lead.update({
      where: { id: leadWithEmail.id },
      data: { unsubscribed: true, unsubscribedAt: new Date() },
    });

    await prisma.emailSequence.updateMany({
      where: { leadId: leadWithEmail.id, status: "active" },
      data: { status: "cancelled" },
    });
  }

  return NextResponse.json({
    status: "unsubscribed",
    email,
    message: "All automated emails have been stopped for this address",
  });
}

// Get all unsubscribed emails (for admin dashboard)
export async function GET() {
  const unsubscribes = await prisma.unsubscribe.findMany({
    orderBy: { unsubscribedAt: "desc" },
    include: {
      lead: {
        select: {
          id: true,
          name: true,
          company: true,
        },
      },
    },
  });

  return NextResponse.json(unsubscribes);
}

// Check if email is unsubscribed
export async function HEAD(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email");
  if (!email) return new NextResponse(null, { status: 400 });

  const unsubscribed = await prisma.unsubscribe.findUnique({ where: { email } });
  return new NextResponse(null, { status: unsubscribed ? 200 : 404 });
}
