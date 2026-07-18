import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { generateQRCodeDataUrl, generateQRCodeSvg } from "@/lib/qr-generator";
import { absoluteUrl } from "@/lib/site";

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
    return NextResponse.json({ url: captureUrl, qr: dataUrl });
  } catch (error) {
    console.error("[capture/qr] generation failed:", error);
    return NextResponse.json({ error: "Failed to generate QR code" }, { status: 500 });
  }
}
