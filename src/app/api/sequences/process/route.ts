import { NextRequest, NextResponse } from "next/server";
import { processSequences } from "@/lib/sequence-processor";
import { assertCronAuth } from "@/lib/cron-auth";

// Advancing sequences sends outbound email across ALL orgs, so this is a
// scheduled job — not a public endpoint. Gate it with the shared cron secret
// (fail-closed when CRON_SECRET is unset), matching every other /api/cron job.
export async function POST(request: NextRequest) {
  const denied = assertCronAuth(request);
  if (denied) return denied;

  const stats = await processSequences();
  return NextResponse.json(stats);
}
