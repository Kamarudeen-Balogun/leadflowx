import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Get app settings
  const settings = await prisma.appSettings.findMany({
    where: { organizationId: auth.organizationId },
  });
  console.log('[Settings GET] Found', settings.length, 'settings for org', auth.organizationId);
  const map: Record<string, string> = {};
  for (const s of settings) {
    map[s.key] = s.value;
    console.log('[Settings GET]', s.key, '=', s.value.substring(0, 20) + '...');
  }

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

  console.log('[Settings GET] Returning keys:', Object.keys(map).join(', '));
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

  return NextResponse.json({ status: "saved" });
}
