import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

// 1x1 transparent GIF (43 bytes)
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

/**
 * GET /api/track/open/[trackingId]
 * Records an email open event and returns a 1x1 transparent GIF.
 * Embedded as <img> in outbound emails.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingId: string }> }
) {
  const { trackingId } = await params;

  if (trackingId) {
    // Fire-and-forget — don't block the pixel response
    prisma.emailEvent
      .create({
        data: {
          trackingId,
          type: "open",
          ip: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || undefined,
          userAgent: request.headers.get("user-agent") || undefined,
        },
      })
      .catch((err) => console.error("[track/open] Failed to record:", err));
  }

  return new Response(PIXEL, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(PIXEL.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
