import { prisma } from "./prisma";
import { getCachedSettings } from "./settings-cache";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://leadflowx-neon.vercel.app";

interface TelegramNotification {
  type: string;
  title: string;
  message: string;
  leadId?: string;
}

// Maps a notification type to the org setting that opts out of a Telegram push
// for it. Types not listed here are always delivered. Reply notifications carry
// a sentiment-specific type (reply_positive/negative) plus the generic
// reply_received; we gate each on the matching toggle. Defaults match the
// settings UI defaults (see src/app/settings/page.tsx).
const TELEGRAM_SETTING_GATES: Record<string, { key: string; default: boolean }> = {
  reply_received: { key: "notifyEmailReply", default: true },
  reply_positive: { key: "notifyPositiveReply", default: true },
  reply_negative: { key: "notifyNegativeReply", default: false },
  reply_questions: { key: "notifyEmailReply", default: true },
};

// Returns false when the org has opted out of Telegram pushes for this type.
async function isTelegramTypeEnabled(
  type: string,
  organizationId?: string
): Promise<boolean> {
  const gate = TELEGRAM_SETTING_GATES[type];
  if (!gate || !organizationId) return true;
  try {
    const settings = await getCachedSettings(organizationId);
    const raw = settings[gate.key];
    if (raw === undefined) return gate.default;
    return raw === "true" || raw === "1";
  } catch {
    return gate.default;
  }
}

/**
 * Get Telegram chat IDs for a specific user or organization
 */
export async function getUserTelegramChatId(userId: string): Promise<string | null> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true },
    });
    return user?.telegramChatId || null;
  } catch {
    return null;
  }
}

/**
 * Get all connected Telegram chat IDs for an organization
 */
export async function getOrganizationTelegramChatIds(organizationId: string): Promise<string[]> {
  try {
    const users = await prisma.user.findMany({
      where: {
        organizationId,
        telegramChatId: { not: null },
      },
      select: { telegramChatId: true },
    });
    return users.map(u => u.telegramChatId).filter(Boolean) as string[];
  } catch {
    return [];
  }
}

/**
 * Send notification to a specific user's Telegram
 */
export async function sendTelegramToUser(
  userId: string,
  notification: TelegramNotification
): Promise<boolean> {
  const chatId = await getUserTelegramChatId(userId);
  if (!chatId) return false;
  
  return sendTelegramMessage(chatId, notification);
}

/**
 * Send notification to all connected users in an organization
 */
export async function sendTelegramNotification(
  notification: TelegramNotification,
  organizationId?: string
): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) return false;

  // Respect the org's per-type Telegram opt-outs.
  if (!(await isTelegramTypeEnabled(notification.type, organizationId))) {
    return false;
  }

  let chatIds: string[] = [];

  if (organizationId) {
    chatIds = await getOrganizationTelegramChatIds(organizationId);
  }

  // Also include legacy chat IDs from env/settings
  const envChatId = process.env.TELEGRAM_CHAT_ID || "";
  if (envChatId && !chatIds.includes(envChatId)) {
    chatIds.push(envChatId);
  }

  // Check app settings for additional chat IDs
  try {
    const setting = await prisma.appSettings.findFirst({
      where: { key: "telegram_chat_ids" },
    });
    if (setting?.value) {
      const stored = JSON.parse(setting.value) as string[];
      for (const id of stored) {
        if (!chatIds.includes(id)) chatIds.push(id);
      }
    }
  } catch {
    // ignore
  }

  if (chatIds.length === 0) return false;

  let anySuccess = false;
  for (const chatId of chatIds) {
    const success = await sendTelegramMessage(chatId, notification);
    if (success) anySuccess = true;
  }

  return anySuccess;
}

/**
 * Send a Telegram message to a specific chat ID
 */
async function sendTelegramMessage(
  chatId: string,
  notification: TelegramNotification
): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) return false;

  let text = `<b>${notification.title}</b>\n\n${notification.message}`;

  if (notification.leadId) {
    text += `\n\n<a href="${APP_URL}/leads/${notification.leadId}">View Lead →</a>`;
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
        }),
      }
    );

    if (response.ok) return true;

    const error = await response.json();
    console.error(`[Telegram] Failed to send to ${chatId}:`, error);

    // Remove disconnected users
    if (error.description?.includes("bot was blocked") || error.error_code === 403) {
      await removeChatIdFromUser(chatId);
    }

    return false;
  } catch (error) {
    console.error(`[Telegram] Error sending to ${chatId}:`, error);
    return false;
  }
}

/**
 * Remove chat ID from user when bot is blocked
 */
async function removeChatIdFromUser(chatId: string): Promise<void> {
  try {
    await prisma.user.updateMany({
      where: { telegramChatId: chatId },
      data: {
        telegramChatId: null,
        telegramUsername: null,
        telegramConnectedAt: null,
      },
    });
  } catch {
    // ignore
  }
}

/**
 * Send test notification
 */
export async function sendTelegramTest(chatId?: string): Promise<boolean> {
  const notification: TelegramNotification = {
    type: "test",
    title: "🔔 LeadFlowX Test Notification",
    message: "Telegram notifications are working! You will now receive updates about your leads.",
  };

  if (chatId) {
    return sendTelegramMessage(chatId, notification);
  }

  return sendTelegramNotification(notification);
}

/**
 * Legacy functions for backward compatibility
 */
export async function addChatId(chatId: string): Promise<void> {
  const setting = await prisma.appSettings.findFirst({
    where: { key: "telegram_chat_ids" },
  });
  const current: string[] = setting?.value ? JSON.parse(setting.value) : [];
  if (!current.includes(chatId)) {
    current.push(chatId);
    if (setting) {
      await prisma.appSettings.update({
        where: { id: setting.id },
        data: { value: JSON.stringify(current) },
      });
    } else {
      await prisma.appSettings.create({
        data: { key: "telegram_chat_ids", value: JSON.stringify(current) },
      });
    }
  }
}

export async function removeChatId(chatId: string): Promise<void> {
  const setting = await prisma.appSettings.findFirst({
    where: { key: "telegram_chat_ids" },
  });
  if (!setting?.value) return;
  const current: string[] = JSON.parse(setting.value);
  const filtered = current.filter((id) => id !== chatId);
  await prisma.appSettings.update({
    where: { id: setting.id },
    data: { value: JSON.stringify(filtered) },
  });
}

export async function getRegisteredChatIds(): Promise<string[]> {
  const ids: string[] = [];
  const envChatId = process.env.TELEGRAM_CHAT_ID || "";
  if (envChatId) ids.push(envChatId);

  try {
    const setting = await prisma.appSettings.findFirst({
      where: { key: "telegram_chat_ids" },
    });
    if (setting?.value) {
      const stored = JSON.parse(setting.value) as string[];
      for (const id of stored) {
        if (!ids.includes(id)) ids.push(id);
      }
    }
  } catch {
    // ignore
  }

  return ids;
}