import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ subdomain: string }> }
) {
  try {
    const { subdomain } = await params;

    // Find website by subdomain
    const website = await prisma.website.findFirst({
      where: { subdomain },
      select: {
        id: true,
        name: true,
        description: true,
        landingPage: true,
        status: true,
      },
    });

    if (!website) {
      return NextResponse.json({ error: "Website not found" }, { status: 404 });
    }

    // If website doesn't have a landing page, return error
    if (!website.landingPage) {
      return NextResponse.json({ error: "Landing page not generated" }, { status: 404 });
    }

    // Return the landing page HTML directly
    return new NextResponse(website.landingPage, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    });
  } catch (err: any) {
    console.error("[Website] Failed to load website:", err.message);
    return NextResponse.json({ error: "Failed to load website" }, { status: 500 });
  }
}