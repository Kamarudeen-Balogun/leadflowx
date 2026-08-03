/**
 * Cloudflare R2 storage for team-chat attachments (images, voice notes, videos,
 * documents). R2 is S3-compatible, so we use the AWS SDK pointed at the R2
 * endpoint. Files are uploaded DIRECTLY from the browser via a presigned PUT
 * URL (so large videos never pass through the Next.js server body limit) and
 * read back via short-lived presigned GET URLs (the bucket stays private).
 *
 * GRACEFUL DEGRADATION: if the R2 credentials aren't set yet, isR2Configured()
 * returns false and the chat UI silently falls back to text-only — no broken
 * uploads, no crashes. Add the env vars below and uploads light up with no code
 * change.
 *
 * Required env (names only — never hardcode secrets):
 *   R2_ACCOUNT_ID           Cloudflare account id (from the R2 dashboard URL)
 *   R2_ACCESS_KEY_ID        R2 API token access key id
 *   R2_SECRET_ACCESS_KEY    R2 API token secret
 *   R2_BUCKET_CHAT          bucket name for chat media (falls back to R2_BUCKET_UPLOADS)
 *   R2_ENDPOINT             optional explicit S3 endpoint; else derived from account id
 */

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";

/** Attachment categories the chat supports. */
export type ChatUploadKind = "image" | "voice" | "video" | "file";

/**
 * Per-type size caps. "Good quality" means we do NOT recompress — we just set a
 * generous ceiling so a single upload can't blow the bucket. Tune freely.
 */
export const UPLOAD_CAPS: Record<ChatUploadKind, number> = {
  image: 15 * 1024 * 1024, // 15 MB — high-res photos/screenshots
  voice: 20 * 1024 * 1024, // 20 MB — several minutes of good-quality audio
  video: 200 * 1024 * 1024, // 200 MB — short clips at full quality
  file: 50 * 1024 * 1024, // 50 MB — documents/archives
};

/** Human-readable cap for error messages ("15 MB"). */
export function capLabel(kind: ChatUploadKind): string {
  return `${Math.round(UPLOAD_CAPS[kind] / (1024 * 1024))} MB`;
}

/** Allowed MIME prefixes per kind — blocks obviously wrong content types. */
const MIME_PREFIX: Record<ChatUploadKind, string[]> = {
  image: ["image/"],
  voice: ["audio/"],
  video: ["video/"],
  file: [
    "application/",
    "text/",
    "image/", // allow images as generic files too
  ],
};

export function isValidMime(kind: ChatUploadKind, mime: string): boolean {
  if (!mime) return kind === "file"; // let unknown documents through
  return MIME_PREFIX[kind].some((p) => mime.startsWith(p));
}

const CHAT_BUCKET = process.env.R2_BUCKET_CHAT || process.env.R2_BUCKET_UPLOADS || "";

/** True only when every credential needed to sign R2 requests is present. */
export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      CHAT_BUCKET
  );
}

let _client: S3Client | null = null;

/** Lazily build the S3 client. Returns null when R2 isn't configured. */
function client(): S3Client | null {
  if (!isR2Configured()) return null;
  if (_client) return _client;
  const endpoint =
    process.env.R2_ENDPOINT ||
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  _client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
  });
  return _client;
}

/** Safe file-extension from a name (lowercased, alnum only, ≤8 chars). */
function extOf(filename: string): string {
  const m = /\.([a-zA-Z0-9]{1,8})$/.exec(filename || "");
  return m ? `.${m[1].toLowerCase()}` : "";
}

/**
 * Create a presigned PUT URL the browser uploads to directly.
 * Returns the URL, the object key to persist on the message, and how long the
 * URL is valid. Throws if R2 isn't configured (callers should check first and
 * fall back to text-only).
 */
export async function presignUpload(opts: {
  organizationId: string;
  kind: ChatUploadKind;
  filename: string;
  contentType: string;
}): Promise<{ uploadUrl: string; key: string; expiresIn: number }> {
  const c = client();
  if (!c) throw new Error("R2 is not configured");

  const key = `chat/${opts.organizationId}/${opts.kind}/${randomUUID()}${extOf(opts.filename)}`;
  const expiresIn = 300; // 5 minutes to complete the upload
  const command = new PutObjectCommand({
    Bucket: CHAT_BUCKET,
    Key: key,
    ContentType: opts.contentType || "application/octet-stream",
  });
  const uploadUrl = await getSignedUrl(c, command, { expiresIn });
  return { uploadUrl, key, expiresIn };
}

/**
 * Create a short-lived presigned GET URL for reading an attachment. Returns
 * null when R2 isn't configured or no key was stored.
 */
export async function presignDownload(key: string | null | undefined, expiresIn = 3600): Promise<string | null> {
  if (!key) return null;
  const c = client();
  if (!c) return null;
  const command = new GetObjectCommand({ Bucket: CHAT_BUCKET, Key: key });
  return getSignedUrl(c, command, { expiresIn });
}

/** Best-effort delete of an attachment object (used when a message is deleted). */
export async function deleteObject(key: string | null | undefined): Promise<void> {
  if (!key) return;
  const c = client();
  if (!c) return;
  try {
    await c.send(new DeleteObjectCommand({ Bucket: CHAT_BUCKET, Key: key }));
  } catch (err) {
    console.error("[R2] Failed to delete object", key, err);
  }
}
