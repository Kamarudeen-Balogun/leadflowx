import { prisma } from "./prisma";
import { sendTelegramNotification } from "./telegram";

interface CreateNotificationInput {
  type: string;
  title: string;
  message: string;
  leadId?: string | null;
  data?: Record<string, unknown> | null;
  sendTelegram?: boolean;
  organizationId?: string;
}

export async function createNotification(input: CreateNotificationInput) {
  const { type, title, message, leadId, data, sendTelegram: shouldSendTelegram = true, organizationId } = input;

  const notification = await prisma.notification.create({
    data: {
      type: type || "system",
      title,
      message,
      leadId: leadId || null,
      data: data ? JSON.stringify(data) : null,
      organizationId: organizationId || null,
    },
  });

  if (shouldSendTelegram) {
    sendTelegramNotification({
      type: type || "system",
      title,
      message,
      leadId: leadId || undefined,
    }).catch((err) => console.error("[Notifications] Telegram error:", err));
  }

  return notification;
}
