import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

/**
 * POST /api/workspace/switch — set the active workspace for the current user.
 * Body: { organizationId }. The user must be a member of the target org.
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const organizationId = String(body.organizationId || "");
  if (!organizationId) {
    return NextResponse.json({ error: "organizationId is required" }, { status: 400 });
  }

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
