import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// Returns the current user's plan/trial/role for the subscription settings page.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { plan: true, trialEndsAt: true, accountType: true },
  });

  return NextResponse.json({
    plan: org?.plan ?? "free",
    trialEndsAt: org?.trialEndsAt ?? null,
    accountType: org?.accountType ?? "organization",
    isAdmin: auth.userRole === "admin",
  });
}

// PATCH — upgrade account type (individual → organization)
export async function PATCH(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { accountType } = body;

  if (accountType !== "organization") {
    return NextResponse.json({ error: "Can only upgrade to organization" }, { status: 400 });
  }

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true },
  });

  if (org?.accountType === "organization") {
    return NextResponse.json({ error: "Already an organization account" }, { status: 400 });
  }

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: { accountType: "organization" },
  });

  return NextResponse.json({ success: true, accountType: "organization" });
}
