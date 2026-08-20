import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { invalidateSettingsCache } from "@/lib/settings-cache";
import { TEMPLATE_CATEGORIES } from "@/lib/workflow-templates-ai";
import { getPlanLimits } from "@/lib/plan-limits";
import {
  getWorkflowTemplatesByCategory,
  createWorkflowFromTemplate,
} from "@/lib/workflow-engine";

const VALID_BUSINESS_TYPES = new Set(TEMPLATE_CATEGORIES.map((c) => c.key));
const VALID_ACCOUNT_TYPES = new Set(["individual", "organization"]);
const VALID_USE_CASES = new Set(["lead_capture", "email_outreach", "scheduling", "crm", "analytics"]);

/**
 * GET /api/onboarding — check onboarding status + pre-fill data
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { accountType: true, useCases: true, teamSize: true, onboardingCompleted: true },
  });

  const profile = await prisma.businessProfile.findUnique({
    where: { organizationId: auth.organizationId },
    select: { businessType: true },
  });

  return NextResponse.json({
    completed: org?.onboardingCompleted ?? false,
    profile: {
      accountType: org?.accountType,
      businessType: profile?.businessType,
      useCases: org?.useCases,
      teamSize: org?.teamSize,
    },
  });
}

/**
 * POST /api/onboarding — save all onboarding answers
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // SEC-A08: onboarding writes org-wide config (accountType, use-cases, team
  // size, per-account-type plan limits, business profile, seeded workflow), so
  // only an owner/admin may complete it. The signup wizard is always run by the
  // org creator (owner), and members never re-run onboarding on an already-
  // completed org, so this doesn't block the legitimate flow.
  if (auth.userRole !== "owner" && auth.userRole !== "admin") {
    return NextResponse.json({ error: "Forbidden — owner or admin only" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));

  const accountType = VALID_ACCOUNT_TYPES.has(body.accountType) ? body.accountType : "organization";
  const businessType = VALID_BUSINESS_TYPES.has(body.businessType) ? body.businessType : "general";
  const useCases = Array.isArray(body.useCases)
    ? body.useCases.filter((uc: string) => VALID_USE_CASES.has(uc))
    : [];
  const teamSize = typeof body.teamSize === "string" ? body.teamSize.slice(0, 20) : null;

  // Load the org's current plan so we can recompute per-account-type limits.
  // Onboarding is where a user first declares individual vs organization, and
  // the two have different leads / email-account / sub-account caps for the
  // same plan tier — so the limits must be recomputed here, not left stale.
  const currentOrg = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { plan: true },
  });
  const limits = getPlanLimits(currentOrg?.plan || "free", accountType);

  // Update organization
  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: {
      accountType,
      useCases: JSON.stringify(useCases),
      teamSize,
      onboardingCompleted: true,
      maxLeads: limits.maxLeads,
      maxEmailAccounts: limits.maxEmailAccounts,
      maxSubAccounts: limits.maxSubAccounts,
    },
  });

  // Upsert business profile
  await prisma.businessProfile.upsert({
    where: { organizationId: auth.organizationId },
    create: {
      organizationId: auth.organizationId,
      businessType,
      businessName: auth.organizationName || null,
    },
    update: { businessType },
  });

  // Mirror business type into app_settings
  await prisma.appSettings.upsert({
    where: {
      key_organizationId: {
        key: "businessType",
        organizationId: auth.organizationId,
      },
    },
    create: {
      organizationId: auth.organizationId,
      key: "businessType",
      value: businessType,
    },
    update: { value: businessType },
  });
  invalidateSettingsCache(auth.organizationId);

  // Auto-seed a starter workflow that matches the chosen business type, so
  // onboarding produces something tangible instead of just saving preferences.
  // We only seed when the org has no workflows yet (first onboarding) and the
  // business type maps to a real template category ("general" has no
  // category-specific templates in the engine, so it is skipped).
  let seededWorkflow: { id: string; name: string } | null = null;
  try {
    if (businessType !== "general") {
      const existingCount = await prisma.workflow.count({
        where: { organizationId: auth.organizationId },
      });
      if (existingCount === 0) {
        const byCategory = getWorkflowTemplatesByCategory();
        const templates = byCategory[businessType];
        if (templates && templates.length > 0) {
          const wf = await createWorkflowFromTemplate(
            templates[0].key,
            auth.organizationId
          );
          seededWorkflow = { id: wf.id, name: wf.name };
        }
      }
    }
  } catch (err) {
    // Seeding is best-effort; never fail onboarding because of it.
    console.error("[Onboarding] Failed to seed starter workflow:", err);
  }

  return NextResponse.json({ success: true, seededWorkflow });
}
