import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

// Returns the current user's plan/trial/role for the subscription settings page.
// Runs server-side (Prisma as postgres) so the browser never needs direct table
// access under the anon key. See src/app/settings/subscription/page.tsx.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { plan: true, trialEndsAt: true },
  });

  return NextResponse.json({
    plan: org?.plan ?? "free",
    trialEndsAt: org?.trialEndsAt ?? null,
    isAdmin: auth.userRole === "admin",
  });
}
