import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * GET /api/workspace — list the workspaces the current user belongs to, plus
 * which one is active. Powers the workspace switcher.
 */
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberships = await prisma.orgMembership.findMany({
    where: { userId: auth.userId },
    select: {
      role: true,
      organization: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const workspaces = memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    role: m.role,
    active: m.organization.id === auth.organizationId,
  }));

  return NextResponse.json({ workspaces, activeOrganizationId: auth.organizationId });
}

/**
 * POST /api/workspace/switch is the canonical switch endpoint, but we also
 * accept POST here for convenience. Body: { organizationId }.
 */
export async function POST(request: NextRequest) {
  return switchWorkspace(request);
}

async function switchWorkspace(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const organizationId = String(body.organizationId || "");
  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
  }

  // The user may only switch to a workspace they actually belong to.
  const membership = await prisma.orgMembership.findUnique({
    where: { userId_organizationId: { userId: auth.userId, organizationId } },
    select: { organizationId: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a member of that workspace" }, { status: 403 });
  }

  await prisma.user.update({
    where: { id: auth.userId },
    data: { activeOrganizationId: organizationId },
  });

  return NextResponse.json({ success: true, activeOrganizationId: organizationId });
}
