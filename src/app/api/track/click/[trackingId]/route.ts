import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTrackedUrl } from "@/lib/click-signing";

/**
 * GET /api/track/click/[trackingId]?url=<encoded destination>&sig=<hmac>
 * Records a click event and 302 redirects to the destination URL.
 * All links in outbound emails are rewritten to go through this endpoint.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingId: string }> }
) {
  const { trackingId } = await params;
  const url = request.nextUrl.searchParams.get("url");
  const sig = request.nextUrl.searchParams.get("sig");

  if (!url) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // SEC-A17: only redirect to destinations WE signed at send time. Without this
  // the endpoint is an open redirect — it would 302 to any http/https `url`,
  // letting an attacker mint `https://<app>/api/track/click/x?url=https://phish`
  // links that borrow this trusted domain for phishing. The HMAC binds the
  // destination to its trackingId; an unsigned or tampered link is rejected.
  // (Tracked links generated before this change lack `sig` and will 400 — an
  // acceptable transitional cost given the open-redirect risk they carry.)
  if (!verifyTrackedUrl(trackingId, url, sig)) {
    return NextResponse.json({ error: "Invalid or unsigned tracking link" }, { status: 400 });
  }

  // Validate the URL (defense in depth — protocol allow-list on top of the sig).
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
