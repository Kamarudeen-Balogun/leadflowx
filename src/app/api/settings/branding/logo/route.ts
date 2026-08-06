import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { checkRateLimit } from "@/lib/sanitize";
import { isR2PublicConfigured, uploadPublicObject } from "@/lib/r2";

// Company logo upload. The resulting public URL is written into
// Organization.brandLogoUrl — the single source of truth every branded surface
// (emails, capture page, booking, forms) already reads via resolveBranding.
//
// Storage: Cloudflare R2 (the platform's standard object store, also used for
// team-chat media). Logos go to a PUBLIC R2 bucket so the URL is stable and
// unauthenticated — emails are opened days later in arbitrary clients, so a
// presigned/expiring URL can't be used. If R2 public assets aren't configured,
// we fall back to a public Supabase Storage bucket so existing deployments keep
// working (graceful degradation — no hard dependency on one backend).

const MAX_BYTES = 512 * 1024; // 500KB — logos should be small.
const ALLOWED = new Map<string, string>([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/svg+xml", "svg"],
  ["image/webp", "webp"],
]);

// ---- Supabase fallback (only used when R2 public assets aren't configured) ----
const SUPABASE_BUCKET = "brand-logos";

function supabaseServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function uploadViaSupabase(
  orgId: string,
  ext: string,
  contentType: string,
  bytes: Buffer,
  cacheBust: number,
): Promise<{ url: string } | { error: string; status: number }> {
  const supabase = supabaseServiceClient();
  if (!supabase) return { error: "Storage is not configured", status: 500 };

  // Ensure the public bucket exists (self-healing; ignore "already exists").
  const { error: bucketErr } = await supabase.storage.createBucket(SUPABASE_BUCKET, {
    public: true,
    fileSizeLimit: MAX_BYTES,
  });
  if (bucketErr && !/exist/i.test(bucketErr.message)) {
    console.error("[branding/logo] supabase bucket ensure failed:", bucketErr.message);
  }

  const path = `${orgId}/logo.${ext}`;
  const { error: uploadErr } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(path, bytes, { contentType, upsert: true });
  if (uploadErr) {
    console.error("[branding/logo] supabase upload failed:", uploadErr.message);
    const missingBucket = /bucket.*not.*found/i.test(uploadErr.message);
    return {
      error: missingBucket ? "Storage bucket not set up. Please contact support." : "Failed to upload logo",
      status: 500,
    };
  }

  const { data: pub } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(path);
  return { url: `${pub.publicUrl}?v=${cacheBust}` };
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

  const bytes = Buffer.from(await file.arrayBuffer());
  // Cache-bust the URL so a re-upload to the same key is picked up immediately
  // by the CDN/email client (public URLs are otherwise cached hard).
  const cacheBust = limit.resetTime;

  let publicUrl: string;
  if (isR2PublicConfigured()) {
    // Deterministic key per org — a re-upload overwrites in place.
    const key = `logos/${auth.organizationId}/logo.${ext}`;
    try {
      const { url } = await uploadPublicObject({ key, body: bytes, contentType: file.type });
      publicUrl = `${url}?v=${cacheBust}`;
    } catch (err) {
      console.error("[branding/logo] R2 upload failed:", err);
      return NextResponse.json({ error: "Failed to upload logo" }, { status: 500 });
    }
  } else {
    const result = await uploadViaSupabase(auth.organizationId, ext, file.type, bytes, cacheBust);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    publicUrl = result.url;
  }

  await prisma.organization.update({
    where: { id: auth.organizationId },
    data: { brandLogoUrl: publicUrl },
  });

  return NextResponse.json({ success: true, url: publicUrl });
}
