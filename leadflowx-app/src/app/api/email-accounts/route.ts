import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const accounts = await prisma.emailAccount.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(accounts.map((a) => ({ ...a, smtpPass: a.smtpPass ? "••••••" : null })));
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { email, provider, smtpHost, smtpPort, smtpUser, smtpPass } = body;

  if (!email) return NextResponse.json({ error: "email is required" }, { status: 400 });

  const existing = await prisma.emailAccount.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: "Email account already exists" }, { status: 409 });

  const account = await prisma.emailAccount.create({
    data: { email, provider: provider || "smtp", smtpHost, smtpPort, smtpUser, smtpPass },
  });

  return NextResponse.json(account, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await prisma.emailAccount.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
