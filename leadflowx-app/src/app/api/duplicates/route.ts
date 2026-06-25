import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const duplicates = await prisma.duplicateLead.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(duplicates);
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const all = searchParams.get("all");

  if (all === "true") {
    const count = await prisma.duplicateLead.deleteMany();
    return NextResponse.json({ deleted: count.count });
  }

  if (!id) {
    return NextResponse.json({ error: "id or all=true is required" }, { status: 400 });
  }

  await prisma.duplicateLead.delete({ where: { id } });
  return NextResponse.json({ deleted: 1 });
}
