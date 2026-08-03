"use client";

/**
 * Client-side chat upload helper. Two-step, browser-direct-to-R2 flow:
 *   1. POST /api/team/chat/upload  → { uploadUrl, key }  (presigned PUT)
 *   2. PUT the raw file straight to R2 (never through our server) with progress
 * The returned `key` is what we persist on the message; the server hands back a
 * short-lived signed GET url when rendering.
 *
 * No recompression happens anywhere — files upload at original quality.
 */

export type ChatUploadKind = "image" | "voice" | "video" | "file";

// Mirror of server UPLOAD_CAPS so we can reject early with a friendly message
// (the server re-validates — this is just UX).
export const CLIENT_CAPS: Record<ChatUploadKind, number> = {
  image: 15 * 1024 * 1024,
  voice: 20 * 1024 * 1024,
  video: 200 * 1024 * 1024,
  file: 50 * 1024 * 1024,
};

export function capLabel(kind: ChatUploadKind): string {
  return `${Math.round(CLIENT_CAPS[kind] / (1024 * 1024))} MB`;
}

/** Classify a File into one of the chat upload kinds by its MIME type. */
export function kindForFile(file: File): ChatUploadKind {
  const t = file.type || "";
  if (t.startsWith("image/")) return "image";
  if (t.startsWith("audio/")) return "voice";
  if (t.startsWith("video/")) return "video";
  return "file";
}

export interface UploadResult {
  key: string;
  meta: { name: string; size: number; mime: string; durationMs?: number };
  kind: ChatUploadKind;
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

/**
 * Upload a file to R2 for the chat. `kindOverride` forces voice (recorded blobs
 * come through as audio but we want the voice UI). Reports 0–100 via onProgress.
 * Returns null and calls onError with a friendly message on failure.
 */
export async function uploadChatFile(
  file: File,
  opts: {
    kindOverride?: ChatUploadKind;
    durationMs?: number;
    onProgress?: (pct: number) => void;
    onError?: (message: string) => void;
  } = {}
): Promise<UploadResult | null> {
  const kind = opts.kindOverride || kindForFile(file);

  if (file.size > CLIENT_CAPS[kind]) {
    opts.onError?.(`${kind === "voice" ? "Voice notes" : `${kind} files`} must be under ${capLabel(kind)}.`);
    return null;
  }

  // 1. Ask the server for a presigned PUT url.
  let uploadUrl: string;
  let key: string;
  try {
    const res = await fetch("/api/team/chat/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        filename: file.name || `${kind}-${Date.now()}`,
        contentType: file.type || "application/octet-stream",
        size: file.size,
      }),
    });
    const data = await readJsonSafe(res);
    if (res.status === 501) {
      opts.onError?.("File sharing isn't turned on for this workspace yet.");
      return null;
    }
    if (!res.ok || !data.uploadUrl || !data.key) {
      opts.onError?.((data.error as string) || "Couldn't start the upload. Please try again.");
      return null;
    }
    uploadUrl = data.uploadUrl as string;
    key = data.key as string;
  } catch {
    opts.onError?.("Couldn't reach the server to start the upload.");
    return null;
  }

  // 2. PUT the file straight to R2 with progress (XHR gives us upload events).
  const ok = await new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && opts.onProgress) opts.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });

  if (!ok) {
    opts.onError?.("Upload failed. Check your connection and try again.");
    return null;
  }

  return {
    key,
    kind,
    meta: {
      name: file.name || `${kind}-${Date.now()}`,
      size: file.size,
      mime: file.type || "application/octet-stream",
      ...(opts.durationMs ? { durationMs: opts.durationMs } : {}),
    },
  };
}
