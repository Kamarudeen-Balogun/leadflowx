import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getPlanLimits } from "@/lib/plan-limits";
import { decidePlanChange } from "@/lib/subscription-status";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: {
      plan: true,
      trialEndsAt: true,
      subscriptionEndsAt: true,
      pendingPlan: true,
      accountType: true,
      maxLeads: true,
      maxEmailAccounts: true,
      maxSubAccounts: true,
    },
  });

  return NextResponse.json({
    plan: org?.plan ?? "free",
    trialEndsAt: org?.trialEndsAt ?? null,
    subscriptionEndsAt: org?.subscriptionEndsAt ?? null,
    pendingPlan: org?.pendingPlan ?? null,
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
  const { accountType, plan, cancelPending } = body;

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true, plan: true, subscriptionEndsAt: true, pendingPlan: true },
  });
  if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

  // Cancel a scheduled (at-period-end) plan switch: clear pendingPlan, keep the
  // current plan running to its expiry.
  if (cancelPending === true) {
    await prisma.organization.update({
      where: { id: auth.organizationId },
      data: { pendingPlan: null },
    });
    return NextResponse.json({ success: true, pendingPlanCleared: true });
  }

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

  const planChanged = newPlan !== org.plan;

  // Account-type-only change (no plan change) — e.g. the "Upgrade to Organization"
  // button. Apply immediately and leave the subscription window untouched.
  if (!planChanged) {
    const limits = getPlanLimits(newPlan, newAccountType);
    await prisma.organization.update({
      where: { id: auth.organizationId },
      data: {
        accountType: newAccountType,
        maxLeads: limits.maxLeads,
        maxEmailAccounts: limits.maxEmailAccounts,
        maxSubAccounts: limits.maxSubAccounts,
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

  // Plan change. Only honor a recognized applyMode; anything else is "unspecified"
  // so an owner with runway is prompted rather than silently forfeiting time.
  const applyMode =
    body.applyMode === "immediate" || body.applyMode === "at_period_end"
      ? body.applyMode
      : undefined;

  const decision = decidePlanChange({
    currentPlan: org.plan,
    requestedPlan: newPlan,
    subscriptionEndsAt: org.subscriptionEndsAt,
    applyMode,
  });

  // Owner has paid runway left and hasn't chosen how to apply the switch — return
  // the trade-off so the UI can offer finish-first vs forfeit. No DB change.
  if (decision.kind === "requires_choice") {
    return NextResponse.json({
      requiresChoice: true,
      currentPlan: decision.currentPlan,
      requestedPlan: decision.requestedPlan,
      daysLeft: decision.daysLeft,
      effectiveDate: decision.effectiveDate,
    });
  }

  // Finish current plan first: store the pending plan; the apply-plan-changes cron
  // flips it at subscriptionEndsAt. Current plan/limits stay live until then.
  if (decision.kind === "scheduled") {
    await prisma.organization.update({
      where: { id: auth.organizationId },
      data: { pendingPlan: decision.pendingPlan },
    });
    return NextResponse.json({
      success: true,
      scheduled: true,
      plan: org.plan,
      pendingPlan: decision.pendingPlan,
      effectiveDate: decision.effectiveDate,
    });
  }

  // Immediate: apply now (fresh window), recompute limits, clear any pending switch.
  const newSubscriptionEndsAt =
    decision.kind === "immediate" ? decision.newSubscriptionEndsAt : org.subscriptionEndsAt;
  const limits = getPlanLimits(newPlan, newAccountType);

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: {
      accountType: newAccountType,
      plan: newPlan,
      maxLeads: limits.maxLeads,
      maxEmailAccounts: limits.maxEmailAccounts,
      maxSubAccounts: limits.maxSubAccounts,
      subscriptionEndsAt: newSubscriptionEndsAt,
      pendingPlan: null,
    },
  });

  return NextResponse.json({
    success: true,
    accountType: newAccountType,
    plan: newPlan,
    maxLeads: limits.maxLeads,
    maxEmailAccounts: limits.maxEmailAccounts,
    maxSubAccounts: limits.maxSubAccounts,
    subscriptionEndsAt: newSubscriptionEndsAt,
  });
}
