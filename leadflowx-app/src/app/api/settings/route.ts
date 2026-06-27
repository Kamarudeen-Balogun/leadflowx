import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await prisma.appSettings.findMany({
    where: { organizationId: auth.organizationId },
  });
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;
  return NextResponse.json(map);
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();

  for (const [key, value] of Object.entries(body)) {
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key, organizationId: auth.organizationId } },
      create: { key, value: String(value), organizationId: auth.organizationId },
      update: { value: String(value) },
    });
  }

  return NextResponse.json({ status: "saved" });
}
