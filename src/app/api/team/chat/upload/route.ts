import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { isR2Configured, isValidMime, presignUpload, capLabel, UPLOAD_CAPS, type ChatUploadKind } from "@/lib/r2";

/**
 * POST /api/team/chat/upload  request a presigned R2 PUT URL so the browser
 * can upload directly (no file passes through the Next.js server). Returns the
 * URL and the object key to persist on the chat message.
 *
 * Body: { kind: "image"|"voice"|"video"|"file", filename: string, contentType: string, size: number }
 *
 * The caller MUST do its own size validation BEFORE calling this — the size
 * field here is a sanity guard. When R2 isn't configured, returns 501 so the
 * chat UI can disable the upload button gracefully.
 */
export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!isR2Configured()) {
    return NextResponse.json({ error: "File uploads aren't available yet." }, { status: 501 });
  }

  const body = await request.json().catch(() => ({}));
  const rawKind = typeof body.kind === "string" ? body.kind : "";
  const filename = typeof body.filename === "string" ? body.filename : `untitled_${rawKind}`;
  const contentType = typeof body.contentType === "string" ? body.contentType : "";
  const size = typeof body.size === "number" ? body.size : 0;

  const ALLOWED: ChatUploadKind[] = ["image", "voice", "video", "file"];
  if (!ALLOWED.includes(rawKind as ChatUploadKind)) {
    return NextResponse.json({ error: "Invalid upload type." }, { status: 400 });
  }
  const kind = rawKind as ChatUploadKind;

  if (!isValidMime(kind, contentType)) {
    return NextResponse.json({ error: `This file type isn't accepted for ${kind} uploads.` }, { status: 400 });
  }

  if (size > UPLOAD_CAPS[kind]) {
    return NextResponse.json(
      { error: `${kind} files must be under ${capLabel(kind)}.` },
      { status: 400 }
    );
  }

  try {
    const { uploadUrl, key, expiresIn } = await presignUpload({
      organizationId: auth.organizationId,
      kind,
      filename,
      contentType,
    });

    return NextResponse.json({
      uploadUrl,
      key,
      expiresIn,
      caps: {
        [kind]: UPLOAD_CAPS[kind],
        label: capLabel(kind),
      },
    });
  } catch (err) {
    console.error("[Chat] Upload presign failed:", err);
    return NextResponse.json(
      { error: "Couldn't prepare the upload. Please try again." },
      { status: 500 }
    );
  }
}
