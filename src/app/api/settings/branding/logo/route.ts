import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { checkRateLimit } from "@/lib/sanitize";

// Company logo upload. Stores the file in a public Supabase Storage bucket
// ("brand-logos") and writes the resulting public URL into
// Organization.brandLogoUrl — the single source of truth every branded surface
// (emails, capture page, booking, forms) already reads via resolveBranding.
//
// Prereq (one-time, manual): a PUBLIC storage bucket named "brand-logos" must
// exist in Supabase. No destructive migration is involved.

const BUCKET = "brand-logos";
const MAX_BYTES = 512 * 1024; // 500KB — logos should be small.
const ALLOWED = new Map<string, string>([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/svg+xml", "svg"],
  ["image/webp", "webp"],
]);

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  // No session persistence — this is a server-side, service-role client.
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Only admins may change org-wide branding (mirrors the branding POST guard).
  if (auth.userRole !== "admin") {
    return NextResponse.json({ error: "Only admins can update branding" }, { status: 403 });
  }

  const limit = checkRateLimit(`logo_upload_${auth.organizationId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many uploads. Try again shortly." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart file upload" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const ext = ALLOWED.get(file.type);
  if (!ext) {
    return NextResponse.json(
      { error: "Unsupported file type. Use PNG, JPG, SVG, or WebP." },
      { status: 400 },
    );
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "File is empty" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Logo must be 500KB or smaller" }, { status: 400 });
  }

  const supabase = serviceClient();
  if (!supabase) {
    return NextResponse.json({ error: "Storage is not configured" }, { status: 500 });
  }

  // Ensure the public bucket exists (self-healing — createBucket is idempotent
  // enough: a "already exists" error is ignored). Avoids a manual setup step.
  const { error: bucketErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: MAX_BYTES,
  });
  if (bucketErr && !/exist/i.test(bucketErr.message)) {
    console.error("[branding/logo] bucket ensure failed:", bucketErr.message);
    // Non-fatal: the bucket may already exist and just not be creatable by us;
    // fall through and let the upload surface the real error if any.
  }

  // Deterministic path per org (overwrite on re-upload so we don't accumulate
  // orphaned files). Cache-bust the public URL with the upload time.
  const path = `${auth.organizationId}/logo.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    contentType: file.type,
    upsert: true,
  });
  if (uploadErr) {
    console.error("[branding/logo] upload failed:", uploadErr.message);
    const missingBucket = /bucket.*not.*found/i.test(uploadErr.message);
    return NextResponse.json(
      {
        error: missingBucket
          ? "Storage bucket not set up. Please contact support."
          : "Failed to upload logo",
      },
      { status: 500 },
    );
  }

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
  // Append a cache-busting query so a re-upload to the same path shows the new
  // image immediately (public CDN URLs are otherwise cached).
  const publicUrl = `${pub.publicUrl}?v=${limit.resetTime}`;

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: { brandLogoUrl: publicUrl },
  });

  return NextResponse.json({ success: true, url: publicUrl });
}
