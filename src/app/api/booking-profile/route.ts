import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { isValidAvailability } from "@/lib/scheduling";
import { sanitizePlainText } from "@/lib/sanitize";

// Public-booking meeting delivery types the host can set as their default.
const MEETING_TYPES = new Set(["video", "in_person", "phone"]);

// A conservative slug: lowercase alnum + single hyphens, 3–40 chars.
function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

async function uniqueSlug(base: string, excludeUserId: string): Promise<string> {
  const root = base || "meet";
  let slug = root;
  let n = 1;
  // Ensure uniqueness across profiles (excluding the caller's own).
  while (true) {
    const existing = await prisma.bookingProfile.findUnique({ where: { slug } });
    if (!existing || existing.userId === excludeUserId) return slug;
    n += 1;
    slug = `${root}-${n}`;
  }
}

// GET /api/booking-profile — fetch (or lazily create) the caller's profile.
export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let profile = await prisma.bookingProfile.findUnique({ where: { userId: auth.userId } });
  if (!profile) {
    const user = await prisma.user.findUnique({ where: { id: auth.userId }, select: { name: true, email: true } });
    const base = normalizeSlug(user?.name || user?.email?.split("@")[0] || "meet");
    // Append a short random suffix so the default public URL isn't guessable
    // from someone's name and can't collide. Users can set a clean custom slug
    // later via PUT.
    const suffix = Math.random().toString(36).slice(2, 8);
    const slug = await uniqueSlug(`${base}-${suffix}`, auth.userId);
    profile = await prisma.bookingProfile.create({
      data: {
        organizationId: auth.organizationId,
        userId: auth.userId,
        slug,
        title: user?.name ? `Book time with ${user.name}` : "Book a meeting",
      },
    });
  }
  return NextResponse.json({ profile });
}

// PUT /api/booking-profile — update the caller's profile.
export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  const existing = await prisma.bookingProfile.findUnique({ where: { userId: auth.userId } });
  if (!existing) {
    return NextResponse.json({ error: "Create your profile first" }, { status: 404 });
  }

  const data: any = {};

  if (typeof body.title === "string") data.title = sanitizePlainText(body.title).slice(0, 120) || "Book a meeting";
  if (typeof body.description === "string") data.description = sanitizePlainText(body.description).slice(0, 1000);
  if (typeof body.timezone === "string") data.timezone = body.timezone.slice(0, 64);
  if (typeof body.isActive === "boolean") data.isActive = body.isActive;

  // Default meeting type + physical location for public bookings. For "video",
  // slots auto-generate a Google Meet link (when connected), so no location is
  // stored. For in_person/phone the location holds the address / number.
  if (body.meetingType != null) {
    const t = String(body.meetingType);
    if (!MEETING_TYPES.has(t)) {
      return NextResponse.json({ error: "Invalid meeting type" }, { status: 400 });
    }
    data.meetingType = t;
    if (t === "video") data.meetingLocation = null;
  }
  if (typeof body.meetingLocation === "string") {
    const loc = sanitizePlainText(body.meetingLocation).slice(0, 500);
    // Only meaningful for in_person/phone; ignored (nulled) for video above.
    if (data.meetingType !== "video") data.meetingLocation = loc || null;
  }

  if (body.slotMinutes != null) {
    const n = Number(body.slotMinutes);
    if (!Number.isFinite(n) || n < 5 || n > 480) {
      return NextResponse.json({ error: "Slot length must be between 5 and 480 minutes" }, { status: 400 });
    }
    data.slotMinutes = Math.round(n);
  }
  if (body.bufferMinutes != null) {
    const n = Number(body.bufferMinutes);
    if (!Number.isFinite(n) || n < 0 || n > 240) {
      return NextResponse.json({ error: "Buffer must be between 0 and 240 minutes" }, { status: 400 });
    }
    data.bufferMinutes = Math.round(n);
  }

  if (body.availability != null) {
    if (!isValidAvailability(body.availability)) {
      return NextResponse.json({ error: "Invalid availability. Each rule needs day (0-6) and start<end times." }, { status: 400 });
    }
    data.availability = JSON.stringify(body.availability);
  }

  if (typeof body.slug === "string" && body.slug.trim()) {
    const desired = normalizeSlug(body.slug);
    if (desired.length < 3) {
      return NextResponse.json({ error: "Slug must be at least 3 characters" }, { status: 400 });
    }
    data.slug = await uniqueSlug(desired, auth.userId);
  }

  const profile = await prisma.bookingProfile.update({ where: { userId: auth.userId }, data });
  return NextResponse.json({ profile });
}
