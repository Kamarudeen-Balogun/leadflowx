import { processSequences } from './sequence-processor';

let sequenceInterval: NodeJS.Timeout | null = null;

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
}

export function stopBackgroundTasks() {
  if (sequenceInterval) {
    clearInterval(sequenceInterval);
    sequenceInterval = null;
  }
}
