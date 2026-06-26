export const runtime = 'nodejs';

import { processSequences } from './sequence-processor';
import { checkEmailReplies } from './email-listener';

let sequenceInterval: NodeJS.Timeout | null = null;
let emailListenerInterval: NodeJS.Timeout | null = null;

export function startBackgroundTasks() {
  // Process email sequences every 60 seconds
  if (!sequenceInterval) {
    console.log('[Background] Starting sequence processor (every 60s)');
    sequenceInterval = setInterval(async () => {
      try {
        const stats = await processSequences();
        if (stats.sent > 0) {
          console.log(`[Background] Sequence processor: sent ${stats.sent} emails`);
        }
      } catch (err) {
        console.error('[Background] Sequence processor error:', err);
      }
    }, 60000); // Every 60 seconds
  }

  // Check email replies every 5 minutes
  if (!emailListenerInterval) {
    console.log('[Background] Starting email reply listener (every 5min)');
    emailListenerInterval = setInterval(async () => {
      try {
        const stats = await checkEmailReplies();
        if (stats.replies > 0) {
          console.log(`[Background] Email listener: checked ${stats.checked}, found ${stats.replies} replies`);
        }
      } catch (err) {
        console.error('[Background] Email listener error:', err);
      }
    }, 300000); // Every 5 minutes
  }
}

export function stopBackgroundTasks() {
  if (sequenceInterval) {
    clearInterval(sequenceInterval);
    sequenceInterval = null;
  }
  if (emailListenerInterval) {
    clearInterval(emailListenerInterval);
    emailListenerInterval = null;
  }
}
