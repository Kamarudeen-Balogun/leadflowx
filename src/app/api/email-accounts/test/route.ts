import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { verifyConnection } from "@/lib/email-sender";

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { accountId } = body;

  if (!accountId) {
    return NextResponse.json({ error: "accountId is required" }, { status: 400 });
  }

  // Scope the account to the caller's org so nobody can probe (or trigger a
  // connection to) another org's mailbox by guessing an id — mirrors the secure
  // sibling email-accounts/send-test.
  const account = await prisma.emailAccount.findFirst({
    where: { id: accountId, organizationId: auth.organizationId },
    select: { id: true },
  });
  if (!account) {
    return NextResponse.json({ error: "Email account not found" }, { status: 404 });
  }

  const result = await verifyConnection(account.id);

  if (result.ok) {
    return NextResponse.json({ success: true, message: "SMTP connection verified successfully" });
  }

  return NextResponse.json(
    { success: false, error: result.error },
    { status: 400 },
  );
}
