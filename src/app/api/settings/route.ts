import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings, invalidateSettingsCache } from "@/lib/settings-cache";
import { createNotification } from "@/lib/notifications";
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
          userJobRole: null,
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
  map.jobRole = auth.userJobRole ?? "";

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

  // Return with cache headers - settings change infrequently
  return NextResponse.json(map, {
    headers: {
      'Cache-Control': 'private, max-age=60, stale-while-revalidate=300',
    },
  });
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();

  // Extract profile fields that should be saved to users/organizations tables
  const { name, jobRole, company, ...otherSettings } = body;

  // Update user profile (name and jobRole)
  if (name !== undefined || jobRole !== undefined) {
    await prisma.user.update({
      where: { id: auth.userId },
      data: {
        ...(name !== undefined && { name }),
        ...(jobRole !== undefined && { jobRole }),
      },
    });
  }

  // Update organization/company name
  if (company !== undefined) {
    await prisma.organization.update({
      where: { id: auth.organizationId },
      data: { name: company },
    });
  }

  // Check if highIntentThreshold is being updated
  const highIntentThreshold = otherSettings.highIntentThreshold ? parseInt(otherSettings.highIntentThreshold) : null;

  // Save other settings to AppSettings
  for (const [key, value] of Object.entries(otherSettings)) {
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key, organizationId: auth.organizationId } },
      create: { key, value: String(value), organizationId: auth.organizationId },
      update: { value: String(value) },
    });
  }

  // If highIntentThreshold changed, re-grade all leads
  if (highIntentThreshold !== null) {
    // Get the old threshold first
    const oldThresholdSetting = await prisma.appSettings.findUnique({
      where: { key_organizationId: { key: 'highIntentThreshold', organizationId: auth.organizationId } },
    });
    const oldThreshold = oldThresholdSetting ? parseInt(oldThresholdSetting.value) : 80;

    // Only process if threshold actually changed
    if (oldThreshold !== highIntentThreshold) {
      // Update pipeline stages based on new threshold
      // Leads with intentScore >= threshold should be HIGH_INTENT
      // Leads with intentScore < threshold should be moved back to their previous stage or AI_QUALIFYING
      
      // First, get all leads for this organization
      const leads = await prisma.lead.findMany({
        where: { organizationId: auth.organizationId },
        select: { id: true, intentScore: true, pipelineStage: true, name: true },
      });

      let promotedCount = 0;
      let demotedCount = 0;
      const promotedLeads: string[] = [];
      const demotedLeads: string[] = [];

      for (const lead of leads) {
        const meetsThreshold = lead.intentScore >= highIntentThreshold;
        const isCurrentlyHighIntent = lead.pipelineStage === "HIGH_INTENT";

        if (meetsThreshold && !isCurrentlyHighIntent) {
          // Move to HIGH_INTENT if not already there
          await prisma.lead.update({
            where: { id: lead.id },
            data: { pipelineStage: "HIGH_INTENT" },
          });
          promotedCount++;
          promotedLeads.push(lead.name);
        } else if (!meetsThreshold && isCurrentlyHighIntent) {
          // Move back to AI_QUALIFYING if no longer meets threshold
          await prisma.lead.update({
            where: { id: lead.id },
            data: { pipelineStage: "AI_QUALIFYING" },
          });
          demotedCount++;
          demotedLeads.push(lead.name);
        }
      }

      // Create notification for threshold change
      if (promotedCount > 0 || demotedCount > 0) {
        const parts: string[] = [];
        if (promotedCount > 0) {
          parts.push(`${promotedCount} lead${promotedCount > 1 ? 's' : ''} promoted to High Intent`);
        }
        if (demotedCount > 0) {
          parts.push(`${demotedCount} lead${demotedCount > 1 ? 's' : ''} removed from High Intent`);
        }

        await createNotification({
          type: "threshold_changed",
          title: "⚡ High Intent Threshold Updated",
          message: `Threshold changed from ${oldThreshold} to ${highIntentThreshold}. ${parts.join(', ')}.`,
          data: { 
            oldThreshold, 
            newThreshold: highIntentThreshold, 
            promotedCount, 
            demotedCount,
            promotedLeads: promotedLeads.slice(0, 5), // First 5 names
            demotedLeads: demotedLeads.slice(0, 5),
          },
          organizationId: auth.organizationId,
          sendTelegram: true,
        });
      }
    }
  }

  // Invalidate cache so next read gets fresh data
  invalidateSettingsCache(auth.organizationId);

  return NextResponse.json({ status: "saved" });
}
