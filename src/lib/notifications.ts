import { prisma } from "./prisma";
import { sendTelegramNotification } from "./telegram";
import { sendSlackNotification } from "./slack";

// High-signal notification types that are worth pushing to a Slack channel.
// Everything else (credits, throttled/system chatter) stays out to avoid noise.
const SLACK_TYPES = new Set<string>([
  "lead_imported",
  "lead_won",
  "lead_lost",
  "meeting_booked",
  "meeting_cancelled",
  "meeting_rescheduled",
  "reply_received",
  "reply_positive",
  "reply_negative",
  "reply_questions",
]);

// Fire-and-forget Slack push for high-signal types. Never throws.
function fanOutSlack(input: {
  type: string;
  title: string;
  message: string;
  organizationId: string;
}) {
  if (!SLACK_TYPES.has(input.type)) return;
  sendSlackNotification(input.organizationId, {
    title: input.title,
    message: input.message,
  }).catch((err) => console.error("[Notifications] Slack error:", err));
}

interface CreateNotificationInput {
  type: string;
  title: string;
  message: string;
  leadId?: string | null;
  data?: Record<string, unknown> | null;
  sendTelegram?: boolean;
  organizationId: string;
  skipDedup?: boolean; // Skip deduplication check
}

// Notification types that should be deduplicated (throttled)
// These won't create duplicate notifications within the throttle window
const THROTTLED_TYPES: Record<string, number> = {
  credits_added: 60000,      // 1 minute - don't spam for each ad watched
  credits_low: 300000,       // 5 minutes - don't repeatedly warn about low credits
  ad_watched: 60000,         // 1 minute
  email_sent: 30000,         // 30 seconds
  lead_enriched: 60000,      // 1 minute
  lead_scored: 60000,        // 1 minute
  draft_ready: 60000,        // 1 minute
  workflow: 300000,          // 5 minutes
  reminder: 3600000,         // 1 hour - don't spam reminders
  lead_won: 0,               // No throttle - always notify for won leads
  lead_lost: 0,              // No throttle - always notify for lost leads
  threshold_changed: 0,      // No throttle - always notify for threshold changes
  lead_imported: 0,          // No throttle - always notify for imports
  duplicate_detected: 60000, // 1 minute - don't spam for duplicates
  import_warning: 60000,     // 1 minute - don't spam for warnings
  meeting_booked: 0,         // No throttle - always notify for new bookings
  meeting_cancelled: 0,      // No throttle - always notify for cancellations
  meeting_rescheduled: 0,    // No throttle - always notify for reschedules
};

// Types that should only have ONE unread notification at a time
// (new one replaces the old one)
const SINGLE_INSTANCE_TYPES = [
  'credits_low',     // Only one "low credits" warning needed
  'subscription',    // Only one subscription notification
];

// Types that should be grouped/consolidated
const GROUPABLE_TYPES: Record<string, { 
  windowMs: number; 
  consolidate: (existing: any[], newNotif: CreateNotificationInput) => { title: string; message: string; data: any };
}> = {
  credits_added: {
    windowMs: 60000, // 1 minute
    consolidate: (existing, newNotif) => {
      const totalCredits = existing.reduce((sum, n) => {
        const d = n.data ? JSON.parse(n.data) : {};
        return sum + (d.credits || 0);
      }, (newNotif.data?.credits as number) || 0);
      
      return {
        title: 'Credits Added',
        message: `You've earned ${totalCredits.toFixed(1)} credits!`,
        data: { credits: totalCredits, count: existing.length + 1 }
      };
    }
  }
};

export async function createNotification(input: CreateNotificationInput) {
  const { 
    type, 
    title, 
    message, 
    leadId, 
    data, 
    sendTelegram: shouldSendTelegram = true, 
    organizationId,
    skipDedup = false 
  } = input;

  // Check for deduplication/throttling
  if (!skipDedup && THROTTLED_TYPES[type]) {
    const throttleMs = THROTTLED_TYPES[type];
    const cutoff = new Date(Date.now() - throttleMs);
    
    // For single-instance types, delete old unread notifications
    if (SINGLE_INSTANCE_TYPES.includes(type)) {
      await prisma.notification.deleteMany({
        where: {
          type,
          organizationId,
          read: false,
        }
      });
    }
    
    // For groupable types, consolidate with existing
    if (GROUPABLE_TYPES[type]) {
      const { windowMs, consolidate } = GROUPABLE_TYPES[type];
      const windowCutoff = new Date(Date.now() - windowMs);
      
      const existing = await prisma.notification.findMany({
        where: {
          type,
          organizationId,
          createdAt: { gte: windowCutoff },
        }
      });
      
      if (existing.length > 0) {
        // Consolidate with existing notifications
        const consolidated = consolidate(existing, input);
        
        // Delete old notifications
        await prisma.notification.deleteMany({
          where: {
            id: { in: existing.map(n => n.id) }
          }
        });
        
        // Create consolidated notification
        const notification = await prisma.notification.create({
          data: {
            type: type || "system",
            title: consolidated.title,
            message: consolidated.message,
            leadId: null,
            data: JSON.stringify(consolidated.data),
            organizationId: organizationId || null,
          },
        });
        
        return notification;
      }
    } else {
      // Check if a similar notification was recently created
      const recent = await prisma.notification.findFirst({
        where: {
          type,
          organizationId,
          createdAt: { gte: cutoff },
        }
      });
      
      if (recent) {
        // Skip creating duplicate notification, but still send Telegram if needed
        if (shouldSendTelegram) {
          sendTelegramNotification({
            type: type || "system",
            title,
            message,
            leadId: leadId || undefined,
          }, organizationId).catch((err) => console.error("[Notifications] Telegram error:", err));
        }
        fanOutSlack({ type, title, message, organizationId });
        return recent; // Return existing notification
      }
    }
  }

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
    }, organizationId).catch((err) => console.error("[Notifications] Telegram error:", err));
  }

  fanOutSlack({ type, title, message, organizationId });

  return notification;
}

// Helper to create a notification that bypasses dedup (for critical alerts)
export async function createCriticalNotification(input: Omit<CreateNotificationInput, 'skipDedup'>) {
  return createNotification({ ...input, skipDedup: true });
}