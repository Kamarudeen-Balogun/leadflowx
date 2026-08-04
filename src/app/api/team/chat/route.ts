import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { presignDownload, isR2Configured } from "@/lib/r2";

/**
 * Team chat messages, scoped to the caller's ACTIVE organization. Membership is
 * implied by getAuthContext resolving a role for the active org — non-members
 * never get a role there, so they can't read or post.
 *
 * GET  /api/team/chat            list recent messages (newest-last), resolve
 *                                presigned attachment URLs, and advance the
 *                                caller's unread cursor (lastReadAt).
 *   ?before=<ISO>   page backwards (older than this createdAt)
 *   ?since=<ISO>    incremental fetch (strictly newer than this) for realtime
 *   ?limit=<n>      page size (default 40, max 100)
 *
 * POST /api/team/chat            send a message.
 */

const DEFAULT_LIMIT = 40;
const MAX_LIMIT = 100;
const MAX_BODY = 4000;

// Shared include so GET/POST serialize identical shapes (incl. the quoted reply).
const MESSAGE_INCLUDE = {
  sender: { select: { id: true, name: true, email: true, avatarUrl: true } },
  reactions: { select: { userId: true, emoji: true } },
  receipts: { select: { userId: true, readAt: true } },
  replyTo: {
    select: {
      id: true,
      senderId: true,
      kind: true,
      body: true,
      deletedAt: true,
      sender: { select: { name: true, email: true } },
    },
  },
} as const;

type SenderSel = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
};

type ReplyRef = {
  id: string;
  senderId: string;
  kind: string;
  body: string | null;
  deletedAt: Date | null;
  sender: { name: string | null; email: string };
} | null;

/** A short, safe one-line preview of a quoted message. */
function replyPreview(r: NonNullable<ReplyRef>): string | null {
  if (r.deletedAt) return null;
  if (r.body) return r.body.replace(/\s+/g, " ").trim().slice(0, 120);
  const label: Record<string, string> = { image: "📷 Photo", video: "🎬 Video", voice: "🎤 Voice note", file: "📎 Document" };
  return label[r.kind] || "Attachment";
}

async function serializeMessage(
  m: {
    id: string;
    kind: string;
    body: string | null;
    attachmentUrl: string | null;
    attachmentMeta: string | null;
    senderId: string;
    createdAt: Date;
    editedAt: Date | null;
    deletedAt: Date | null;
    replyToId?: string | null;
    replyTo?: ReplyRef;
    sender: SenderSel;
    reactions: { userId: string; emoji: string }[];
    receipts: { userId: string; readAt: Date }[];
  },
  titleByUser: Map<string, { role: string; title: string | null }>
) {
  const deleted = !!m.deletedAt;
  // Group reactions by emoji with the set of userIds who reacted.
  const reactionMap = new Map<string, string[]>();
  for (const r of m.reactions) {
    const arr = reactionMap.get(r.emoji) || [];
    arr.push(r.userId);
    reactionMap.set(r.emoji, arr);
  }
  const meta = titleByUser.get(m.senderId);
  return {
    id: m.id,
    kind: m.kind,
    body: deleted ? null : m.body,
    // Never leak the object key; hand back a short-lived signed URL instead.
    attachmentUrl: deleted ? null : await presignDownload(m.attachmentUrl),
    attachmentMeta: deleted || !m.attachmentMeta ? null : safeParse(m.attachmentMeta),
    senderId: m.senderId,
    sender: {
      id: m.sender.id,
      name: m.sender.name,
      email: m.sender.email,
      avatarUrl: m.sender.avatarUrl,
      role: meta?.role ?? "viewer",
      title: meta?.title ?? null,
    },
    createdAt: m.createdAt.toISOString(),
    editedAt: m.editedAt ? m.editedAt.toISOString() : null,
    deleted,
    reactions: Array.from(reactionMap.entries()).map(([emoji, userIds]) => ({ emoji, userIds })),
    receipts: m.receipts.map((r) => ({ userId: r.userId, readAt: r.readAt.toISOString() })),
    replyTo:
      m.replyTo != null
        ? {
            id: m.replyTo.id,
            senderId: m.replyTo.senderId,
            senderName: m.replyTo.sender.name || m.replyTo.sender.email.split("@")[0],
            kind: m.replyTo.kind,
            preview: replyPreview(m.replyTo),
          }
        : null,
  };
}

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const before = searchParams.get("before");
  const since = searchParams.get("since");
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(searchParams.get("limit")) || DEFAULT_LIMIT));

  const where: Record<string, unknown> = { organizationId: auth.organizationId };
  if (before) where.createdAt = { lt: new Date(before) };
  if (since) where.createdAt = { gt: new Date(since) };

  const rows = await prisma.chatMessage.findMany({
    where,
    orderBy: { createdAt: since ? "asc" : "desc" },
    take: limit,
    include: MESSAGE_INCLUDE,
  });

  // Resolve each sender's per-org role + office title from their membership.
  const senderIds = Array.from(new Set(rows.map((r) => r.senderId)));
  const memberships = senderIds.length
    ? await prisma.orgMembership.findMany({
        where: { organizationId: auth.organizationId, userId: { in: senderIds } },
        select: { userId: true, role: true, title: true },
      })
    : [];
  const titleByUser = new Map(memberships.map((m) => [m.userId, { role: m.role, title: m.title }]));

  // A plain (non-incremental) fetch returns newest-first from the DB; flip to
  // chronological for the client so it can append naturally.
  const ordered = since ? rows : [...rows].reverse();
  const messages = await Promise.all(ordered.map((m) => serializeMessage(m, titleByUser)));

  // Advance the caller's unread cursor — opening/refreshing the chat = read.
  await prisma.orgMembership
    .update({
      where: { userId_organizationId: { userId: auth.userId, organizationId: auth.organizationId } },
      data: { lastReadAt: new Date() },
    })
    .catch(() => {});

  // On the initial (non-incremental) load, include lightweight context the
  // client needs: the org id for the realtime channel and the member count for
  // "read by all" receipts.
  if (!since) {
    const [memberCount, members] = await Promise.all([
      prisma.orgMembership.count({ where: { organizationId: auth.organizationId } }),
      prisma.orgMembership.findMany({
        where: { organizationId: auth.organizationId },
        select: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      }),
    ]);
    return NextResponse.json({
      messages,
      currentUserId: auth.userId,
      organizationId: auth.organizationId,
      organizationName: auth.organizationName,
      memberCount,
      members: members.map((m) => ({
        id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
      })),
      uploadsEnabled: isR2Configured(),
    });
  }

  return NextResponse.json({ messages, currentUserId: auth.userId });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const kind: string = ["text", "voice", "file", "image", "video"].includes(body.kind) ? body.kind : "text";
  const text: string = typeof body.body === "string" ? body.body.trim().slice(0, MAX_BODY) : "";
  const attachmentUrl: string | null = typeof body.attachmentKey === "string" ? body.attachmentKey : null;
  const attachmentMeta = body.attachmentMeta ? JSON.stringify(body.attachmentMeta).slice(0, 2000) : null;
  const replyToIdRaw: string | null = typeof body.replyToId === "string" ? body.replyToId : null;

  // A message must carry something: text, or an attachment.
  if (kind === "text" && !text) {
    return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  }
  if (kind !== "text" && !attachmentUrl) {
    return NextResponse.json({ error: "Attachment is missing. Please try the upload again." }, { status: 400 });
  }

  // Validate the reply target is a real message in THIS org (prevents cross-org
  // quoting or replying to a stranger's message id).
  let replyToId: string | null = null;
  if (replyToIdRaw) {
    const parent = await prisma.chatMessage.findFirst({
      where: { id: replyToIdRaw, organizationId: auth.organizationId },
      select: { id: true },
    });
    replyToId = parent?.id ?? null;
  }

  try {
    const created = await prisma.chatMessage.create({
      data: {
        organizationId: auth.organizationId,
        senderId: auth.userId,
        kind,
        body: text || null,
        attachmentUrl,
        attachmentMeta,
        replyToId,
      },
      include: MESSAGE_INCLUDE,
    });

    const membership = await prisma.orgMembership.findUnique({
      where: { userId_organizationId: { userId: auth.userId, organizationId: auth.organizationId } },
      select: { role: true, title: true },
    });
    const titleByUser = new Map([[auth.userId, { role: membership?.role ?? auth.userRole, title: membership?.title ?? null }]]);

    const message = await serializeMessage(created, titleByUser);
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    console.error("[Chat] Failed to send message:", err);
    return NextResponse.json({ error: "Couldn't send that message. Please try again." }, { status: 500 });
  }
}
