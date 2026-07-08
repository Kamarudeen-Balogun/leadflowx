import { NextResponse } from "next/server";
import { processSequences } from "@/lib/sequence-processor";

export async function POST() {
  const stats = await processSequences();
  return NextResponse.json(stats);
}
