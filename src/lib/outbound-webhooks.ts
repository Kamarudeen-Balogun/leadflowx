/**
 * Outbound webhook delivery for Zapier/Make/custom integrations.
 *
 * Fire-and-forget: dispatch never throws and must never block the action that
 * triggered it (creating a lead, booking a meeting, etc.). Each endpoint is
 * delivered independently with its own try/catch, through the SSRF-safe fetch,
 * and signed with a per-endpoint HMAC so receivers can verify authenticity.
 */

import crypto from "crypto";
import { prisma } from "./prisma";
import { decrypt } from "./encryption";
import { safeFetch } from "./safe-fetch";

/** Canonical event catalog. Endpoints subscribe to a subset of these. */
export const WEBHOOK_EVENTS = [
  "lead.created",
  "lead.stage_changed",
  "meeting.booked",
  "meeting.cancelled",
  "meeting.rescheduled",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/**
 * Deliver an event to every active endpoint in the org that is subscribed to it.
 * Best-effort: swallows all errors, records last delivery status per endpoint.
 */
export async function dispatchWebhookEvent(
  organizationId: string,
  eventType: WebhookEvent,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: { organizationId, isActive: true },
    });
    if (endpoints.length === 0) return;

    const subscribed = endpoints.filter((e) => {
      try {
        const events = JSON.parse(e.events || "[]");
        return Array.isArray(events) && events.includes(eventType);
      } catch {
        return false;
      }
    });
    if (subscribed.length === 0) return;

    const envelope = {
      id: crypto.randomUUID(),
      event: eventType,
      createdAt: new Date().toISOString(),
      data,
    };
    const bodyStr = JSON.stringify(envelope);

    await Promise.allSettled(
      subscribed.map((endpoint) => deliverOne(endpoint, bodyStr)),
    );
  } catch (err) {
    console.error("[outbound-webhooks] dispatch error:", (err as Error)?.message);
  }
}

async function deliverOne(
  endpoint: { id: string; url: string; secret: string },
  bodyStr: string,
): Promise<void> {
  let status: number | null = null;
  try {
    let signingKey: string;
    try {
      signingKey = decrypt(endpoint.secret);
    } catch {
      // Legacy/plaintext secret — use as-is rather than dropping the delivery.
      signingKey = endpoint.secret;
    }
    const signature = crypto.createHmac("sha256", signingKey).update(bodyStr).digest("hex");

    const res = await safeFetch(
      endpoint.url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LeadFlowX-Signature": `sha256=${signature}`,
        },
        body: bodyStr,
      },
      { timeoutMs: 10_000 },
    );
    status = res.status;
  } catch (err) {
    console.error(`[outbound-webhooks] delivery to ${endpoint.id} failed:`, (err as Error)?.message);
  } finally {
    // Record the outcome without letting a DB hiccup surface to the caller.
    try {
      await prisma.webhookEndpoint.update({
        where: { id: endpoint.id },
        data: { lastStatus: status ?? undefined, lastDeliveryAt: new Date() },
      });
    } catch {
      /* best-effort */
    }
  }
}
