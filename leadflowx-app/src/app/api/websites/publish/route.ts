import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ─── POST publish website ─────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const organizationId = request.headers.get("x-organization-id");
    const body = await request.json();

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID required" }, { status: 401 });
    }

    const { id, subdomain } = body;

    if (!id) {
      return NextResponse.json({ error: "Website ID is required" }, { status: 400 });
    }

    // Check website ownership
    const website = await prisma.website.findUnique({ where: { id } });
    if (!website || website.organizationId !== organizationId) {
      return NextResponse.json({ error: "Website not found" }, { status: 404 });
    }

    // Update subdomain if provided
    if (subdomain && subdomain !== website.subdomain) {
      // Check subdomain uniqueness
      const existing = await prisma.website.findFirst({
        where: { subdomain, id: { not: id } },
      });
      if (existing) {
        return NextResponse.json({ error: "Subdomain already in use" }, { status: 409 });
      }

      await prisma.website.update({
        where: { id },
        data: { subdomain },
      });
    }

    // Publish the website
    const published = await prisma.website.update({
      where: { id },
      data: {
        status: "published",
        publishedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      website: published,
      message: "Website published successfully",
    });
  } catch (err: any) {
    console.error("[API] Failed to publish website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── POST unpublish website ───────────────────────────────────────────────────

export async function PUT(request: NextRequest) {
  try {
    const organizationId = request.headers.get("x-organization-id");
    const body = await request.json();

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID required" }, { status: 401 });
    }

    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "Website ID is required" }, { status: 400 });
    }

    // Check website ownership
    const website = await prisma.website.findUnique({ where: { id } });
    if (!website || website.organizationId !== organizationId) {
      return NextResponse.json({ error: "Website not found" }, { status: 404 });
    }

    // Unpublish the website
    const unpublished = await prisma.website.update({
      where: { id },
      data: {
        status: "draft",
        publishedAt: null,
      },
    });

    return NextResponse.json({
      success: true,
      website: unpublished,
      message: "Website unpublished",
    });
  } catch (err: any) {
    console.error("[API] Failed to unpublish website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}