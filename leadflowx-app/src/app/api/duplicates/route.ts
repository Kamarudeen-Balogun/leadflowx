import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const duplicates = await prisma.duplicateLead.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(duplicates);
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const all = searchParams.get("all");

  if (all === "true") {
    const count = await prisma.duplicateLead.deleteMany({ where: { organizationId: auth.organizationId } });
    return NextResponse.json({ deleted: count.count });
  }

  if (!id) {
    return NextResponse.json({ error: "id or all=true is required" }, { status: 400 });
  }

  await prisma.duplicateLead.deleteMany({ where: { id, organizationId: auth.organizationId } });
  return NextResponse.json({ deleted: 1 });
}
