import { NextRequest, NextResponse } from "next/server";
import { getTwitterAuthUrl } from "@/lib/twitter-oauth";
import { getAuthContext } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get request origin for redirect
  const requestOrigin = request.headers.get("origin") || request.nextUrl.origin;

  // Generate Twitter OAuth URL
  const authUrl = getTwitterAuthUrl(auth.organizationId, auth.userId, requestOrigin);

  return NextResponse.json({ authUrl });
}
