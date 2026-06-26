import { NextResponse } from "next/server";
import { listSources } from "@/lib/source-normalizer";

// GET: List all available lead sources with their field mappings
export async function GET() {
  const sources = listSources();
  return NextResponse.json({ sources });
}
