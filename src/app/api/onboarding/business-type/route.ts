import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { invalidateSettingsCache } from "@/lib/settings-cache";
import { TEMPLATE_CATEGORIES } from "@/lib/workflow-templates-ai";

// The canonical set of business types is the workflow template categories, so a
// selection here maps 1:1 to the templates surfaced in the Workflows gallery.
const VALID_TYPES = new Set(TEMPLATE_CATEGORIES.map((c) => c.key));

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const profile = await prisma.businessProfile.findUnique({
    where: { organizationId: auth.organizationId },
    select: { businessType: true, businessName: true },
  });

  return NextResponse.json({ profile });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // SEC-A08: business type is org-wide config (drives the workflow gallery and
  // app_settings), so restrict writes to owner/admin. Reads (GET) stay open to
  // any member.
  if (auth.userRole !== "owner" && auth.userRole !== "admin") {
    return NextResponse.json({ error: "Forbidden — owner or admin only" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const businessType = typeof body.businessType === "string" ? body.businessType : "";

  if (!VALID_TYPES.has(businessType)) {
    return NextResponse.json(
      { error: "Invalid business type" },
      { status: 400 },
    );
  }

  // Upsert the profile (one per org, keyed by organizationId).
  const profile = await prisma.businessProfile.upsert({
    where: { organizationId: auth.organizationId },
    create: {
      organizationId: auth.organizationId,
      businessType,
      businessName: auth.organizationName || null,
    },
    update: { businessType },
    select: { businessType: true, businessName: true },
  });

  // Mirror into app_settings for cheap reads elsewhere (e.g. Workflows gallery
  // defaulting its category filter to the org's business type).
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

  return NextResponse.json({ success: true, profile });
}
