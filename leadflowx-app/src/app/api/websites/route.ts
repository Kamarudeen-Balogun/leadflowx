import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// ─── GET all websites for current organization ────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // Support both session-based and header-based authentication
    let auth = await getAuthContext();
    
    // If session-based auth fails, try header-based auth
    if (!auth) {
      const organizationId = request.headers.get("x-organization-id");
      if (organizationId) {
        const organization = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: {
            id: true,
            name: true,
            plan: true,
            trialEndsAt: true,
            maxLeads: true,
            maxEmailAccounts: true,
            maxSubAccounts: true
          }
        });
        
        if (organization) {
          auth = {
            userId: "system",
            organizationId: organization.id,
            organizationName: organization.name || "",
            userRole: "admin",
            userEmail: "system@leadflowx.app",
            userName: "System",
          };
        }
      }
    }
    
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const websites = await prisma.website.findMany({
      where: { organizationId: auth.organizationId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(websites);
  } catch (err: any) {
    console.error("[API] Failed to fetch websites:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── POST create new website ──────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const organizationId = request.headers.get("x-organization-id");
    const body = await request.json();

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID required" }, { status: 401 });
    }

    const { name, subdomain, description, fields, webhookUrl, status } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Website name is required" }, { status: 400 });
    }

    if (!subdomain?.trim()) {
      return NextResponse.json({ error: "Subdomain is required" }, { status: 400 });
    }

    // Validate subdomain format
    if (!/^[a-z0-9-]+$/.test(subdomain)) {
      return NextResponse.json(
        { error: "Subdomain must contain only lowercase letters, numbers, and hyphens" },
        { status: 400 },
      );
    }

    // Check if subdomain already exists
    const existingBySubdomain = await prisma.website.findFirst({ where: { subdomain } });
    if (existingBySubdomain) {
      return NextResponse.json({ error: "Subdomain already in use" }, { status: 409 });
    }

    // Check if website name already exists for this organization
    const existingByName = await prisma.website.findFirst({
      where: { name, organizationId },
    });
    if (existingByName) {
      return NextResponse.json({ error: "Website name already exists for this organization" }, { status: 409 });
    }

    const website = await prisma.website.create({
      data: {
        name,
        subdomain,
        description: description || "",
        fields: JSON.stringify(fields || []),
        webhookUrl: webhookUrl || null,
        status: status || "draft",
        organizationId,
      },
    });

    return NextResponse.json(website, { status: 201 });
  } catch (err: any) {
    console.error("[API] Failed to create website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── PUT update website ───────────────────────────────────────────────────────

export async function PUT(request: NextRequest) {
  try {
    const organizationId = request.headers.get("x-organization-id");
    const body = await request.json();

    if (!organizationId) {
      return NextResponse.json({ error: "Organization ID required" }, { status: 401 });
    }

    const { id, name, subdomain, description, fields, webhookUrl, status } = body;

    if (!id) {
      return NextResponse.json({ error: "Website ID is required" }, { status: 400 });
    }

    // Check website ownership
    const website = await prisma.website.findUnique({ where: { id } });
    if (!website || website.organizationId !== organizationId) {
      return NextResponse.json({ error: "Website not found" }, { status: 404 });
    }

    // Check subdomain uniqueness (if changing)
    if (subdomain && subdomain !== website.subdomain) {
      const existing = await prisma.website.findFirst({
        where: { subdomain, id: { not: id } },
      });
      if (existing) {
        return NextResponse.json({ error: "Subdomain already in use" }, { status: 409 });
      }
    }

    const updated = await prisma.website.update({
      where: { id },
      data: {
        name: name ?? website.name,
        subdomain: subdomain ?? website.subdomain,
        description: description ?? website.description,
        fields: fields ? JSON.stringify(fields) : website.fields,
        webhookUrl: webhookUrl ?? website.webhookUrl,
        status: status ?? website.status,
      },
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("[API] Failed to update website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// ─── DELETE website ───────────────────────────────────────────────────────────

export async function DELETE(request: NextRequest) {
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

    await prisma.website.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[API] Failed to delete website:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}