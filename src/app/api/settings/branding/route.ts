import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import {
  sanitizePlainText,
  sanitizeHexColor,
  sanitizeUrl,
  checkRateLimit,
} from "@/lib/sanitize";
import { isPaidPlan } from "@/lib/branding";

// Length caps keep stored branding sane and the public page from being abused
// as a text dump. Sanitized values are truncated to these before persisting.
const LIMITS = {
  headline: 80,
  subtext: 160,
  buttonLabel: 30,
};

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: {
      plan: true,
      subscriptionEndsAt: true,
      brandLogoUrl: true,
      brandColor: true,
      brandHeadline: true,
      brandSubtext: true,
      brandButtonLabel: true,
    },
  });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    branding: {
      brandLogoUrl: org.brandLogoUrl ?? "",
      brandColor: org.brandColor ?? "",
      brandHeadline: org.brandHeadline ?? "",
      brandSubtext: org.brandSubtext ?? "",
      brandButtonLabel: org.brandButtonLabel ?? "",
    },
    paid: isPaidPlan(org),
  });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Only admins may change org-wide branding.
  if (auth.userRole !== "admin") {
    return NextResponse.json({ error: "Only admins can update branding" }, { status: 403 });
  }

  const limit = checkRateLimit(`branding_${auth.organizationId}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many updates. Try again shortly." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const asString = (v: unknown) => (typeof v === "string" ? v : "");

  // Every field is sanitized before it ever touches the DB. The public capture
  // page also re-sanitizes on render (defense in depth) — see resolveBranding.
  const headline = sanitizePlainText(asString(body.brandHeadline)).slice(0, LIMITS.headline);
  const subtext = sanitizePlainText(asString(body.brandSubtext)).slice(0, LIMITS.subtext);
  const buttonLabel = sanitizePlainText(asString(body.brandButtonLabel)).slice(0, LIMITS.buttonLabel);

  const rawColor = asString(body.brandColor).trim();
  const color = rawColor === "" ? "" : sanitizeHexColor(rawColor);
  if (rawColor !== "" && color === "") {
    return NextResponse.json({ error: "Brand color must be a valid hex value like #2563EB" }, { status: 400 });
  }

  const rawLogo = asString(body.brandLogoUrl).trim();
  const logoUrl = rawLogo === "" ? "" : sanitizeUrl(rawLogo);
  if (rawLogo !== "" && logoUrl === "") {
    return NextResponse.json({ error: "Logo URL must be a valid http(s) URL" }, { status: 400 });
  }

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: {
      // Empty string clears the field (falls back to defaults on render).
      brandHeadline: headline || null,
      brandSubtext: subtext || null,
      brandButtonLabel: buttonLabel || null,
      brandColor: color || null,
      brandLogoUrl: logoUrl || null,
    },
  });

  return NextResponse.json({ status: "saved" });
}
