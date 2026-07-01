import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings, invalidateSettingsCache } from "@/lib/settings-cache";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const map = await getCachedSettings(auth.organizationId);

  // Add user profile data
  map.name = auth.userName;
  map.email = auth.userEmail;
  map.role = auth.userRole;

  // Get company from organizations table
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { name: true },
  });
  if (org) map.company = org.name;

  return NextResponse.json(map);
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();

  for (const [key, value] of Object.entries(body)) {
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key, organizationId: auth.organizationId } },
      create: { key, value: String(value), organizationId: auth.organizationId },
      update: { value: String(value) },
    });
  }

  // Invalidate cache so next read gets fresh data
  invalidateSettingsCache(auth.organizationId);

  return NextResponse.json({ status: "saved" });
}
