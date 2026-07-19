import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQRCodeDataUrl, generateQRCodeSvg } from "@/lib/qr-generator";
import { absoluteUrl } from "@/lib/site";
import { BRANDING_SELECT, resolveBranding } from "@/lib/branding";

/**
 * Generate a QR code that points to the current org's public capture page.
 * Authenticated: only a signed-in user can mint their own org's QR.
 */
export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const format = request.nextUrl.searchParams.get("format") || "png";
  const captureUrl = absoluteUrl(`/c/${auth.organizationId}`);

  try {
    if (format === "svg") {
      const svg = await generateQRCodeSvg(captureUrl, { margin: 2 });
      return new NextResponse(svg, {
        headers: {
          "Content-Type": "image/svg+xml",
          "Content-Disposition": 'attachment; filename="leadflowx-qr.svg"',
        },
      });
    }

    const dataUrl = await generateQRCodeDataUrl(captureUrl, { size: 640, margin: 2 });

    // Include resolved branding so the tools page can pre-fill the embed widget
    // snippet (accent color + heading) to match the business's capture page.
    const org = await prisma.organization.findUnique({
      where: { id: auth.organizationId },
      select: BRANDING_SELECT,
    });
    const brand = org ? resolveBranding(org) : null;

    return NextResponse.json({
      url: captureUrl,
      qr: dataUrl,
      brand: brand
        ? { color: brand.color, title: brand.headline, buttonLabel: brand.buttonLabel }
        : null,
    });
  } catch (error) {
    console.error("[capture/qr] generation failed:", error);
    return NextResponse.json({ error: "Failed to generate QR code" }, { status: 500 });
  }
}
