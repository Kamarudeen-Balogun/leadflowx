import { processSequences } from './sequence-processor';
import { checkEmailReplies } from './email-listener';

let sequenceInterval: NodeJS.Timeout | null = null;
let emailListenerInterval: NodeJS.Timeout | null = null;

export function startBackgroundTasks() {
  // Process email sequences every 60 seconds
  if (!sequenceInterval) {
    sequenceInterval = setInterval(async () => {
      try {
        await processSequences();
      } catch (err) {
        console.error('[Background] Sequence processor error:', err);
      }
    }, 60000); // Every 60 seconds
  }

  // Check email replies every 5 minutes
  if (!emailListenerInterval) {
    emailListenerInterval = setInterval(async () => {
      try {
        await checkEmailReplies();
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
