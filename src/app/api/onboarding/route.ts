import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { invalidateSettingsCache } from "@/lib/settings-cache";
import { TEMPLATE_CATEGORIES } from "@/lib/workflow-templates-ai";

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

  const body = await request.json().catch(() => ({}));

  const accountType = VALID_ACCOUNT_TYPES.has(body.accountType) ? body.accountType : "organization";
  const businessType = VALID_BUSINESS_TYPES.has(body.businessType) ? body.businessType : "general";
  const useCases = Array.isArray(body.useCases)
    ? body.useCases.filter((uc: string) => VALID_USE_CASES.has(uc))
    : [];
  const teamSize = typeof body.teamSize === "string" ? body.teamSize.slice(0, 20) : null;

  // Update organization
  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: {
      accountType,
      useCases: JSON.stringify(useCases),
      teamSize,
      onboardingCompleted: true,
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

  return NextResponse.json({ success: true });
}
