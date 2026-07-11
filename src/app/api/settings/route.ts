import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings, invalidateSettingsCache } from "@/lib/settings-cache";
import { randomBytes } from "crypto";

// Generate a random webhook secret
function generateWebhookSecret(): string {
  return randomBytes(32).toString('hex');
}

export async function GET(request: NextRequest) {
  // Support both session-based and header-based authentication
  let auth = await getAuthContext();
  
  // If session-based auth fails, try header-based auth
  if (!auth) {
    const organizationId = request.headers.get("x-organization-id");
    if (organizationId) {
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          plan: true,
          trialEndsAt: true,
          maxLeads: true,
          maxEmailAccounts: true,
          maxSubAccounts: true
        }
      });
      
      if (organization) {
        auth = {
          userId: "system",
          organizationId: organization.id,
          organizationName: organization.name || "",
          userRole: "admin",
          userEmail: "system@leadflowx.app",
          userName: "System",
        };
      }
    }
  }
  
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

  // Ensure webhook secret exists - generate if not present
  if (!map.webhookSecret) {
    const newSecret = generateWebhookSecret();
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key: 'webhookSecret', organizationId: auth.organizationId } },
      create: { key: 'webhookSecret', value: newSecret, organizationId: auth.organizationId },
      update: { value: newSecret },
    });
    map.webhookSecret = newSecret;
    // Invalidate cache to ensure fresh data on next read
    invalidateSettingsCache(auth.organizationId);
  }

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
