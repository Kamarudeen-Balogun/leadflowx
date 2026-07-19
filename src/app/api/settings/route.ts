import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings, invalidateSettingsCache } from "@/lib/settings-cache";
import { createNotification } from "@/lib/notifications";
import { randomBytes } from "crypto";
import {
  sanitizeName,
  sanitizeString,
  sanitizeInteger,
  checkRateLimit,
} from "@/lib/sanitize";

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

  // Rate limiting
  const rateLimitKey = `settings_put_${auth.organizationId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 30, 60000); // 30 updates per minute
  if (!rateLimit.allowed) {
    return NextResponse.json({
      error: "Rate limit exceeded. Please try again later.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
    }, { status: 429 });
  }

  const body = await request.json();

  // ── Sanitize all input fields ─────────────────────────────────────────────
  const name = body.name !== undefined ? sanitizeName(body.name) : undefined;
  const jobRole = body.jobRole !== undefined ? sanitizeString(body.jobRole) : undefined;
  const company = body.company !== undefined ? sanitizeName(body.company) : undefined;

  // Validate sanitized values
  if (body.name !== undefined && !name) {
    return NextResponse.json({ error: "Invalid name value" }, { status: 400 });
  }
  if (body.company !== undefined && !company) {
    return NextResponse.json({ error: "Invalid company value" }, { status: 400 });
  }

  // Extract other settings
  const { name: _, jobRole: __, company: ___, ...otherSettings } = body;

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
  const highIntentThreshold = otherSettings.highIntentThreshold ? 
    sanitizeInteger(otherSettings.highIntentThreshold) : null;

  // Validate threshold range
  if (highIntentThreshold !== null && (highIntentThreshold < 0 || highIntentThreshold > 100)) {
    return NextResponse.json({ error: "High Intent Threshold must be between 0 and 100" }, { status: 400 });
  }

  // Save other settings to AppSettings (with sanitization)
  const allowedSettings = [
    'highIntentThreshold', 'autoProcess', 'emailNotifications', 'telegramNotifications',
    'slackNotifications', 'webhookUrl', 'makeWebhookUrl', 'enrichmentEnabled',
    'autoScoringEnabled', 'autoEmailEnabled', 'defaultEmailTemplate', 'replyTrackingEnabled',
    'leadStaleDays', 'maxRetries', 'retryDelay', 'enrichmentPriority', 'scoringModel',
    'emailProvider', 'smtpHost', 'smtpPort', 'smtpUser', 'imapHost', 'imapPort',
    'imapUser', 'telegramBotToken', 'telegramChatId', 'slackWebhookUrl',
    'intentThreshold', 'highIntentTarget', 'enrichmentRateTarget', 'darkMode',
    'notifyEmailReply', 'notifyPositiveReply', 'notifyNegativeReply', 'notifySequenceComplete', 'notifyDailyDigest',
    'emailTemplateStyle',
  ];

  for (const [key, value] of Object.entries(otherSettings)) {
    // Only allow whitelisted settings keys
    if (!allowedSettings.includes(key)) {
      console.warn(`Attempted to set disallowed setting: ${key}`);
      continue;
    }

    // Sanitize the key and value
    const sanitizedKey = sanitizeString(key);
    const sanitizedValue = sanitizeString(String(value));

    if (!sanitizedKey) continue;

    await prisma.appSettings.upsert({
      where: { key_organizationId: { key: sanitizedKey, organizationId: auth.organizationId } },
      create: { key: sanitizedKey, value: sanitizedValue, organizationId: auth.organizationId },
      update: { value: sanitizedValue },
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
