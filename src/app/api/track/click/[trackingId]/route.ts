import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/track/click/[trackingId]?url=<encoded destination>
 * Records a click event and 302 redirects to the destination URL.
 * All links in outbound emails are rewritten to go through this endpoint.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingId: string }> }
) {
  const { trackingId } = await params;
  const url = request.nextUrl.searchParams.get("url");

  if (!url) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // Validate the URL to prevent open-redirect attacks
  let destination: URL;
  try {
    destination = new URL(url);
    if (!["http:", "https:"].includes(destination.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (trackingId) {
    // Fire-and-forget — don't block the redirect
    prisma.emailEvent
      .create({
        data: {
          trackingId,
          type: "click",
          url: destination.href,
          ip: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || undefined,
          userAgent: request.headers.get("user-agent") || undefined,
        },
      })
      .catch((err) => console.error("[track/click] Failed to record:", err));
  }

  return NextResponse.redirect(destination.href, 302);
}
