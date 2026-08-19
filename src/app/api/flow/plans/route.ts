import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { getPlanLimits } from "@/lib/plan-limits";
import { computeSubscriptionEndsAt } from "@/lib/subscription-status";

export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get("orgId");

  if (orgId) {
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: {
        id: true,
        name: true,
        plan: true,
        accountType: true,
        maxLeads: true,
        maxEmailAccounts: true,
        maxSubAccounts: true,
        trialEndsAt: true,
        subscriptionEndsAt: true,
        _count: { select: { users: true, leads: true } },
      },
    });
    if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    return NextResponse.json(org);
  }

  const orgs = await prisma.organization.findMany({
    select: {
      id: true,
      name: true,
      plan: true,
      accountType: true,
      maxLeads: true,
      maxEmailAccounts: true,
      maxSubAccounts: true,
      createdAt: true,
      _count: { select: { users: true, leads: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json(orgs);
}

export async function PATCH(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const { orgId, plan, accountType } = body;

  if (!orgId) {
    return NextResponse.json({ error: "orgId is required" }, { status: 400 });
  }

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { plan: true, accountType: true },
  });
  if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

  const newPlan = plan || org.plan;
  const newAccountType = accountType || org.accountType;

  if (!["free", "monthly", "yearly"].includes(newPlan)) {
    return NextResponse.json({ error: "Invalid plan. Use: free, monthly, yearly" }, { status: 400 });
  }
  if (!["individual", "organization"].includes(newAccountType)) {
    return NextResponse.json({ error: "Invalid accountType. Use: individual, organization" }, { status: 400 });
  }

  const limits = getPlanLimits(newPlan, newAccountType);

  const updated = await prisma.organization.update({
    where: { id: orgId },
    data: {
      plan: newPlan,
      accountType: newAccountType,
      maxLeads: limits.maxLeads,
      maxEmailAccounts: limits.maxEmailAccounts,
      maxSubAccounts: limits.maxSubAccounts,
      // Admin is authoritative: granting a paid plan stamps a fresh expiry so the
      // credit gate meters it correctly (SEC-006). Previously this wrote null,
      // which the gate read as "never charge" forever. free → clear the date.
      subscriptionEndsAt: newPlan === "free" ? null : computeSubscriptionEndsAt(newPlan),
    },
    select: {
      id: true,
      name: true,
      plan: true,
      accountType: true,
      maxLeads: true,
      maxEmailAccounts: true,
      maxSubAccounts: true,
    },
  });

  return NextResponse.json({ success: true, organization: updated });
}
