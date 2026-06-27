const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

interface TelegramNotification {
  type: string;
  title: string;
  message: string;
  leadId?: string;
}

export async function sendTelegramNotification(notification: TelegramNotification): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.log("[Telegram] Not configured — skipping notification");
    return false;
  }

  try {
    let text = `<b>${notification.title}</b>\n\n${notification.message}`;

    if (notification.leadId) {
      text += `\n\n<a href="${APP_URL}/leads/${notification.leadId}">View Lead →</a>`;
    }

    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text,
        parse_mode: "HTML",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error("[Telegram] Failed to send notification:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[Telegram] Error sending notification:", error);
    return false;
  }
}

export async function sendTelegramTest(): Promise<boolean> {
  return sendTelegramNotification({
    type: "test",
    title: "🔔 LeadFlowX Test Notification",
    message: "Telegram notifications are working! You will now receive updates about your leads.",
  });
}
