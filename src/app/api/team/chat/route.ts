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

type SenderSel = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
};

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
    include: {
      sender: { select: { id: true, name: true, email: true, avatarUrl: true } },
      reactions: { select: { userId: true, emoji: true } },
      receipts: { select: { userId: true, readAt: true } },
    },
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
    const memberCount = await prisma.orgMembership.count({ where: { organizationId: auth.organizationId } });
    return NextResponse.json({
      messages,
      currentUserId: auth.userId,
      organizationId: auth.organizationId,
      organizationName: auth.organizationName,
      memberCount,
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

  // A message must carry something: text, or an attachment.
  if (kind === "text" && !text) {
    return NextResponse.json({ error: "Message can't be empty." }, { status: 400 });
  }
  if (kind !== "text" && !attachmentUrl) {
    return NextResponse.json({ error: "Attachment is missing. Please try the upload again." }, { status: 400 });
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
      },
      include: {
        sender: { select: { id: true, name: true, email: true, avatarUrl: true } },
        reactions: { select: { userId: true, emoji: true } },
        receipts: { select: { userId: true, readAt: true } },
      },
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
