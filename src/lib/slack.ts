/**
 * Slack notifications via a per-org incoming-webhook URL.
 *
 * The webhook URL is stored encrypted in AppSettings (key `slackWebhookUrl`) and
 * read through the 60s settings cache — the same hot path Telegram uses, so this
 * adds no extra per-notification DB query beyond the cached read. Delivery is
 * fire-and-forget: it never throws and no-ops when Slack is disabled or unset.
 */

import { getCachedSettings } from "./settings-cache";
import { decrypt } from "./encryption";
import { safeFetch } from "./safe-fetch";

interface SlackMessage {
  title: string;
  message: string;
  /** Optional link surfaced as a context line under the message. */
  url?: string;
}

/**
 * Post a message to the org's Slack channel. No-op unless `slackEnabled` is on
 * and a `slackWebhookUrl` is configured. Never throws.
 */
export async function sendSlackNotification(
  organizationId: string,
  { title, message, url }: SlackMessage,
): Promise<void> {
  try {
    const settings = await getCachedSettings(organizationId);
    const enabled = settings.slackEnabled === "true" || settings.slackEnabled === "1";
    if (!enabled) return;

    const encrypted = settings.slackWebhookUrl;
    if (!encrypted) return;

    let webhookUrl: string;
    try {
      webhookUrl = decrypt(encrypted);
    } catch {
      return; // corrupt/unreadable secret — stay silent
    }
    if (!webhookUrl) return;

    const blocks: unknown[] = [
      {
        type: "section",
        text: { type: "mrkdwn", text: `*${title}*\n${message}` },
      },
    ];
    if (url) {
      blocks.push({
        type: "context",
        elements: [{ type: "mrkdwn", text: `<${url}|Open in LeadFlowX>` }],
      });
    }

    // Host-allowlist as defense-in-depth; the SSRF IP/DNS checks still run for
    // any host not on the list.
    await safeFetch(
      webhookUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `${title}\n${message}`, blocks }),
      },
      { allowHosts: ["hooks.slack.com"], timeoutMs: 8_000 },
    );
  } catch (err) {
    console.error("[slack] notification error:", (err as Error)?.message);
  }
}
