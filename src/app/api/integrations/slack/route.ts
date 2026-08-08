import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { getCachedSettings, invalidateSettingsCache } from "@/lib/settings-cache";
import { encrypt } from "@/lib/encryption";
import { checkRateLimit } from "@/lib/sanitize";
import { assertSafeRequestUrl } from "@/lib/safe-fetch";

// GET /api/integrations/slack — current Slack config (never returns the raw URL).
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = await getCachedSettings(auth.organizationId);
  return NextResponse.json({
    enabled: settings.slackEnabled === "true" || settings.slackEnabled === "1",
    configured: !!settings.slackWebhookUrl,
  });
}

// PUT /api/integrations/slack — set/clear the encrypted webhook URL + enabled flag.
export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["owner", "admin"].includes(auth.userRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!checkRateLimit(`integrations_slack_${auth.organizationId}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const enabled = body.enabled === true;
  const rawUrl = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : undefined;

  // Set/replace the webhook URL when provided. Validate it's a real Slack
  // incoming-webhook host and SSRF-safe before storing (encrypted).
  if (rawUrl !== undefined && rawUrl !== "") {
    try {
      await assertSafeRequestUrl(rawUrl, { allowHosts: ["hooks.slack.com"] });
    } catch {
      return NextResponse.json({ error: "Enter a valid https://hooks.slack.com/… webhook URL." }, { status: 400 });
    }
    let host: string;
    try {
      host = new URL(rawUrl).hostname.toLowerCase();
    } catch {
      return NextResponse.json({ error: "Invalid webhook URL." }, { status: 400 });
    }
    if (host !== "hooks.slack.com") {
      return NextResponse.json({ error: "The URL must be a Slack incoming webhook (hooks.slack.com)." }, { status: 400 });
    }
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key: "slackWebhookUrl", organizationId: auth.organizationId } },
      create: { key: "slackWebhookUrl", value: encrypt(rawUrl), organizationId: auth.organizationId },
      update: { value: encrypt(rawUrl) },
    });
  }

  // Explicit clear.
  if (rawUrl === "") {
    await prisma.appSettings.deleteMany({
      where: { key: "slackWebhookUrl", organizationId: auth.organizationId },
    });
  }

  await prisma.appSettings.upsert({
    where: { key_organizationId: { key: "slackEnabled", organizationId: auth.organizationId } },
    create: { key: "slackEnabled", value: enabled ? "true" : "false", organizationId: auth.organizationId },
    update: { value: enabled ? "true" : "false" },
  });

  invalidateSettingsCache(auth.organizationId);
  return NextResponse.json({ status: "saved", enabled });
}
