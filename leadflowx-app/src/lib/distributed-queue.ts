import { Queue, Worker, QueueEvents } from 'bullmq';
import { Redis } from '@upstash/redis';

// Shared Redis connection for BullMQ
let redisConnection: any = null;

function getConnection() {
  if (redisConnection) return redisConnection;

  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    // Upstash Redis — use REST API via custom connection
    // BullMQ needs ioredis-compatible connection, so we use the URL directly
    const url = process.env.UPSTASH_REDIS_REST_URL.replace('https://', 'rediss://');
    redisConnection = {
      connection: {
        url: url,
        password: process.env.UPSTASH_REDIS_REST_TOKEN,
        tls: true,
        maxRetriesPerRequest: null,
      },
    };
  } else {
    // Local dev — use in-memory fallback (BullMQ still needs Redis)
    // For local dev without Redis, fall back to the original queue processor
    redisConnection = null;
  }

  return redisConnection;
}

// Queue instances
let leadQueue: Queue | null = null;
let emailQueue: Queue | null = null;
let enrichmentQueue: Queue | null = null;

export function getLeadQueue(): Queue | null {
  const conn = getConnection();
  if (!conn) return null;
  if (!leadQueue) leadQueue = new Queue('lead-processing', conn);
  return leadQueue;
}

export function getEmailQueue(): Queue | null {
  const conn = getConnection();
  if (!conn) return null;
  if (!emailQueue) emailQueue = new Queue('email-sending', conn);
  return emailQueue;
}

export function getEnrichmentQueue(): Queue | null {
  const conn = getConnection();
  if (!conn) return null;
  if (!enrichmentQueue) enrichmentQueue = new Queue('lead-enrichment', conn);
  return enrichmentQueue;
}

// Worker factory — call this in instrumentation.ts to start workers
export function createWorkers() {
  const conn = getConnection();
  if (!conn) return { started: false, reason: 'No Redis connection' };

  const workers: Worker[] = [];

  // Lead processing worker
  const leadWorker = new Worker('lead-processing', async (job) => {
    const { leadId } = job.data;
    console.log(`[Queue] Processing lead ${leadId} (job ${job.id})`);

    // Import dynamically to avoid circular deps
    const { processQueue } = await import('@/lib/queue-processor');
    const result = await processQueue();

    return { leadId, ...result };
  }, {
    ...conn,
    concurrency: 5, // Process 5 jobs concurrently per worker
    limiter: {
      max: 100,
      duration: 60 * 1000, // Max 100 jobs per minute
    },
  });

  leadWorker.on('completed', (job) => {
    console.log(`[Queue] Job ${job.id} completed`);
  });

  leadWorker.on('failed', (job, err) => {
    console.error(`[Queue] Job ${job?.id} failed:`, err.message);
  });

  workers.push(leadWorker);

  // Email sending worker
  const emailWorker = new Worker('email-sending', async (job) => {
    const { sequenceEmailId } = job.data;
    console.log(`[Queue] Sending email ${sequenceEmailId} (job ${job.id})`);

    const { processSequences } = await import('@/lib/sequence-processor');
    const result = await processSequences();

    return { sequenceEmailId, ...result };
  }, {
    ...conn,
    concurrency: 3,
    limiter: {
      max: 50,
      duration: 60 * 1000,
    },
  });

  workers.push(emailWorker);

  return { started: true, workers };
}

// Helper to add jobs
export async function enqueueLeadProcessing(leadId: string, priority: number = 0) {
  const queue = getLeadQueue();
  if (!queue) {
    // Fallback to in-memory queue
    const { enqueueLead } = await import('@/lib/queue-processor');
    return enqueueLead(leadId, priority);
  }

  return queue.add('process-lead', { leadId }, {
    priority,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: 1000,
  });
}

export async function enqueueEmailSend(sequenceEmailId: string) {
  const queue = getEmailQueue();
  if (!queue) return null;

  return queue.add('send-email', { sequenceEmailId }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 10000 },
    removeOnComplete: 100,
    removeOnFail: 1000,
  });
}

export async function getQueueStats() {
  const leadQ = getLeadQueue();
  const emailQ = getEmailQueue();

  if (!leadQ || !emailQ) return null;

  const [leadWaiting, leadActive, leadCompleted, leadFailed] = await Promise.all([
    leadQ.getWaitingCount(),
    leadQ.getActiveCount(),
    leadQ.getCompletedCount(),
    leadQ.getFailedCount(),
  ]);

  const [emailWaiting, emailActive] = await Promise.all([
    emailQ.getWaitingCount(),
    emailQ.getActiveCount(),
  ]);

  return {
    lead: { waiting: leadWaiting, active: leadActive, completed: leadCompleted, failed: leadFailed },
    email: { waiting: emailWaiting, active: emailActive },
  };
}
