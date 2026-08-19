import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getPlanLimits } from "@/lib/plan-limits";
import { computeSubscriptionEndsAt, isPaidActive } from "@/lib/subscription-status";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: {
      plan: true,
      trialEndsAt: true,
      accountType: true,
      maxLeads: true,
      maxEmailAccounts: true,
      maxSubAccounts: true,
    },
  });

  return NextResponse.json({
    plan: org?.plan ?? "free",
    trialEndsAt: org?.trialEndsAt ?? null,
    accountType: org?.accountType ?? "organization",
    maxLeads: org?.maxLeads ?? 50,
    maxEmailAccounts: org?.maxEmailAccounts ?? 1,
    maxSubAccounts: org?.maxSubAccounts ?? 0,
    isAdmin: auth.isPlatformAdmin,
    userRole: auth.userRole,
    organizationId: auth.organizationId,
    homeOrganizationId: auth.homeOrganizationId,
    isHomeWorkspace: auth.organizationId === auth.homeOrganizationId,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (auth.userRole !== "owner") {
    return NextResponse.json({ error: "Only the account owner can change the plan" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const { accountType, plan } = body;

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true, plan: true, subscriptionEndsAt: true },
  });
  if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

  const newAccountType = accountType || org.accountType;
  const newPlan = plan || org.plan;

  if (!["individual", "organization"].includes(newAccountType)) {
    return NextResponse.json({ error: "Invalid account type" }, { status: 400 });
  }
  // Individual → Organization is a one-way door: the reverse switch is blocked so
  // the "not reversible" upgrade warning shown in the UI is literally true.
  if (org.accountType === "organization" && newAccountType === "individual") {
    return NextResponse.json(
      { error: "Organization accounts can't be switched back to Individual." },
      { status: 400 }
    );
  }
  if (!["free", "monthly", "yearly"].includes(newPlan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const limits = getPlanLimits(newPlan, newAccountType);

  // Stamp a real subscriptionEndsAt whenever a paid plan is assigned (SEC-006).
  // Previously this was a no-op, leaving paid plans at null forever → the credit
  // gate never charged. free → null; an already-active paid plan keeps its
  // remaining runway (no silent reset); any other paid assignment (fresh, lapsed,
  // or null) gets a fresh expiry. The finish-vs-forfeit choice lands in a later
  // commit; here we only guarantee a paid plan always has an expiry.
  const newSubscriptionEndsAt =
    newPlan === "free"
      ? null
      : isPaidActive(org)
        ? org.subscriptionEndsAt
        : computeSubscriptionEndsAt(newPlan);

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: {
      accountType: newAccountType,
      plan: newPlan,
      maxLeads: limits.maxLeads,
      maxEmailAccounts: limits.maxEmailAccounts,
      maxSubAccounts: limits.maxSubAccounts,
      subscriptionEndsAt: newSubscriptionEndsAt,
    },
  });

  return NextResponse.json({
    success: true,
    accountType: newAccountType,
    plan: newPlan,
    maxLeads: limits.maxLeads,
    maxEmailAccounts: limits.maxEmailAccounts,
    maxSubAccounts: limits.maxSubAccounts,
  });
}
