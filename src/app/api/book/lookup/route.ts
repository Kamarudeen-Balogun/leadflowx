import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/sanitize";

/**
 * PUBLIC booking-code lookup. Given a booking code (from the confirmation email)
 * plus the invitee's email, returns the secret manage token so the invitee can
 * reach their manage page without the emailed link.
 *
 * We require BOTH the code AND the matching email: the code alone is short and
 * type-able (so brute-forceable), and pairing it with the email raises the bar
 * to reach the secret manage token. Rate-limited hard per IP.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  // Hard cap: this is the brute-force surface for short booking codes.
  if (!checkRateLimit(`book_lookup_ip_${ip}`, 8, 60 * 60_000).allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a while and try again." },
      { status: 429, headers: CORS_HEADERS },
    );
  }

  const body = await request.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  const email = String(body.email || "").trim().toLowerCase();
  if (!code || !email) {
    return NextResponse.json(
      { error: "Enter your booking code and the email you booked with." },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const meeting = await prisma.meeting.findUnique({
    where: { bookingCode: code },
    select: { inviteeEmail: true, manageToken: true },
  });

  // Uniform response on any mismatch so the endpoint doesn't confirm which of
  // code/email was wrong (avoids leaking valid codes).
  if (!meeting || meeting.inviteeEmail.toLowerCase() !== email || !meeting.manageToken) {
    return NextResponse.json(
      { error: "No booking matches that code and email." },
      { status: 404, headers: CORS_HEADERS },
    );
  }

  return NextResponse.json({ manageToken: meeting.manageToken }, { headers: CORS_HEADERS });
}
