import { NextRequest, NextResponse } from "next/server";
import { verifyConnection } from "@/lib/email-sender";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { accountId } = body;

  if (!accountId) {
    return NextResponse.json({ error: "accountId is required" }, { status: 400 });
  }

  const result = await verifyConnection(accountId);

  if (result.ok) {
    return NextResponse.json({ success: true, message: "SMTP connection verified successfully" });
  }

  return NextResponse.json(
    { success: false, error: result.error },
    { status: 400 },
  );
}
