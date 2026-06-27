import { prisma } from "./prisma";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

interface TelegramNotification {
  type: string;
  title: string;
  message: string;
  leadId?: string;
}

async function getChatIds(): Promise<string[]> {
  const ids: string[] = [];

  // Legacy single chat ID from env
  const envChatId = process.env.TELEGRAM_CHAT_ID || "";
  if (envChatId) ids.push(envChatId);

  // Multi-user chat IDs from settings
  try {
    const setting = await prisma.appSettings.findUnique({ where: { key: "telegram_chat_ids" } });
    if (setting?.value) {
      const stored = JSON.parse(setting.value) as string[];
      for (const id of stored) {
        if (!ids.includes(id)) ids.push(id);
      }
    }
  } catch {
    // ignore parse errors
  }

  return ids;
}

export async function sendTelegramNotification(notification: TelegramNotification): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) {
    console.log("[Telegram] Not configured — skipping notification");
    return false;
  }

  const chatIds = await getChatIds();
  if (chatIds.length === 0) {
    console.log("[Telegram] No chat IDs configured — skipping notification");
    return false;
  }

  let text = `<b>${notification.title}</b>\n\n${notification.message}`;

  if (notification.leadId) {
    text += `\n\n<a href="${APP_URL}/leads/${notification.leadId}">View Lead →</a>`;
  }

  let anySuccess = false;

  for (const chatId of chatIds) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
        }),
      });

      if (response.ok) {
        anySuccess = true;
      } else {
        const error = await response.json();
        console.error(`[Telegram] Failed to send to ${chatId}:`, error);

        // Remove chat ID if bot was blocked or chat not found
        if (error.description?.includes("bot was blocked") || error.error_code === 403) {
          await removeChatId(chatId);
        }
      }
    } catch (error) {
      console.error(`[Telegram] Error sending to ${chatId}:`, error);
    }
  }

  return anySuccess;
}

export async function sendTelegramTest(chatId?: string): Promise<boolean> {
  if (chatId) {
    return sendToSingleChatId(chatId, {
      type: "test",
      title: "🔔 LeadFlowX Test Notification",
      message: "Telegram notifications are working! You will now receive updates about your leads.",
    });
  }
  return sendTelegramNotification({
    type: "test",
    title: "🔔 LeadFlowX Test Notification",
    message: "Telegram notifications are working! You will now receive updates about your leads.",
  });
}

async function sendToSingleChatId(chatId: string, notification: TelegramNotification): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) return false;

  try {
    const text = `<b>${notification.title}</b>\n\n${notification.message}`;
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function addChatId(chatId: string): Promise<void> {
  const setting = await prisma.appSettings.findUnique({ where: { key: "telegram_chat_ids" } });
  const current: string[] = setting?.value ? JSON.parse(setting.value) : [];
  if (!current.includes(chatId)) {
    current.push(chatId);
    await prisma.appSettings.upsert({
      where: { key: "telegram_chat_ids" },
      update: { value: JSON.stringify(current) },
      create: { key: "telegram_chat_ids", value: JSON.stringify(current) },
    });
  }
}

export async function removeChatId(chatId: string): Promise<void> {
  const setting = await prisma.appSettings.findUnique({ where: { key: "telegram_chat_ids" } });
  if (!setting?.value) return;
  const current: string[] = JSON.parse(setting.value);
  const filtered = current.filter((id) => id !== chatId);
  await prisma.appSettings.upsert({
    where: { key: "telegram_chat_ids" },
    update: { value: JSON.stringify(filtered) },
    create: { key: "telegram_chat_ids", value: JSON.stringify(filtered) },
  });
}

export async function getRegisteredChatIds(): Promise<string[]> {
  return getChatIds();
}
