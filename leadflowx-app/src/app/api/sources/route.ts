import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { listSources } from "@/lib/source-normalizer";

// GET: List all available lead sources with their field mappings
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sources = listSources();
  return NextResponse.json({ sources });
}
