# LeadFlowX Scaling Guide

This guide covers strategies and implementations for scaling LeadFlowX to handle high traffic and large user bases.

## Table of Contents

1. [Database Optimization](#database-optimization)
2. [Caching Strategy](#caching-strategy)
3. [Queue-Based Processing](#queue-based-processing)
4. [CDN & Static Assets](#cdn--static-assets)
5. [API Rate Limiting](#api-rate-limiting)
6. [Load Balancing](#load-balancing)
7. [Monitoring & Observability](#monitoring--observability)
8. [Cost Optimization](#cost-optimization)

---

## Database Optimization

### 1. Connection Pooling (Already Configured)

Supabase provides connection pooling via pgBouncer. Ensure your `DATABASE_URL` uses port 6543:

```
postgresql://postgres:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
```

For direct connections (migrations), use port 5432:
```
DATABASE_DIRECT_URL=postgresql://postgres:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
```

### 2. Prisma Optimization

The current Prisma setup is good. Additional optimizations:

```typescript
// prisma/schema.prisma - Add these generator options
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}

// For connection pooling with Supabase
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DATABASE_DIRECT_URL")
}
```

### 3. Database Indexes

Ensure proper indexes on frequently queried columns:

```sql
-- Users table
CREATE INDEX IF NOT EXISTS users_email_idx ON users(email);
CREATE INDEX IF NOT EXISTS users_org_id_idx ON users("orgId");
CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);

-- Leads table
CREATE INDEX IF NOT EXISTS leads_org_id_idx ON leads("orgId");
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status);
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads("createdAt");
CREATE INDEX IF NOT EXISTS leads_email_idx ON leads(email);
CREATE INDEX IF NOT EXISTS leads_org_status_idx ON leads("orgId", status);

-- Workflows table
CREATE INDEX IF NOT EXISTS workflows_org_id_idx ON workflows("orgId");
CREATE INDEX IF NOT EXISTS workflows_active_idx ON workflows("isActive");

-- Email templates
CREATE INDEX IF NOT EXISTS email_templates_org_id_idx ON email_templates("orgId");
```

### 4. Query Optimization

Use `select` to fetch only needed fields:

```typescript
// Bad - fetches all fields
const leads = await prisma.lead.findMany();

// Good - fetches only needed fields
const leads = await prisma.lead.findMany({
  select: {
    id: true,
    email: true,
    firstName: true,
    status: true,
  },
});
```

Use pagination for large datasets:

```typescript
const leads = await prisma.lead.findMany({
  skip: (page - 1) * pageSize,
  take: pageSize,
  orderBy: { createdAt: 'desc' },
});
```

---

## Caching Strategy

### 1. Upstash Redis (Already Installed)

Use Redis for:
- Session caching
- API response caching
- Rate limiting counters
- Real-time data

### 2. Implementation

```typescript
// src/lib/cache.ts
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// Cache wrapper
export async function cacheGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = 3600
): Promise<T> {
  const cached = await redis.get<T>(key);
  if (cached) return cached;

  const data = await fetcher();
  await redis.setex(key, ttl, JSON.stringify(data));
  return data;
}

// Cache invalidation
export async function cacheInvalidate(pattern: string) {
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
```

### 3. What to Cache

| Data Type | TTL | Cache Key Pattern |
|-----------|-----|-------------------|
| User credits | 60s | `user:{id}:credits` |
| Organization plan | 300s | `org:{id}:plan` |
| Email templates | 300s | `org:{id}:templates` |
| Workflow list | 120s | `org:{id}:workflows` |
| Lead counts | 30s | `org:{id}:leads:count` |

---

## Queue-Based Processing

### 1. BullMQ Setup (Already Installed)

Move heavy operations to background jobs:

```typescript
// src/lib/queue.ts
import { Queue, Worker, Job } from 'bullmq';
import { redis } from './cache';

// Define queues
export const emailQueue = new Queue('emails', { connection: redis });
export const enrichmentQueue = new Queue('enrichment', { connection: redis });
export const workflowQueue = new Queue('workflows', { connection: redis });

// Job types
interface EmailJob {
  to: string;
  subject: string;
  body: string;
  leadId: string;
}

// Email worker
const emailWorker = new Worker<EmailJob>(
  'emails',
  async (job: Job<EmailJob>) => {
    // Process email sending
    const { to, subject, body } = job.data;
    // ... send email logic
  },
  { connection: redis, concurrency: 10 }
);
```

### 2. Operations to Queue

| Operation | Queue | Priority |
|-----------|-------|----------|
| Send email | emails | High |
| Lead enrichment | enrichment | Medium |
| AI scoring | enrichment | Medium |
| Workflow execution | workflows | Low |
| Webhook delivery | webhooks | Medium |
| Analytics processing | analytics | Low |

---

## CDN & Static Assets

### 1. Vercel Edge Network

Vercel automatically provides:
- Global CDN
- Edge caching
- Image optimization

### 2. Next.js Image Optimization

```tsx
import Image from 'next/image';

// Automatic optimization
<Image
  src="/logo.png"
  alt="Logo"
  width={200}
  height={50}
  priority // For above-fold images
/>
```

### 3. Static Generation

Pre-render pages where possible:

```typescript
// src/app/docs/[slug]/page.tsx
export async function generateStaticParams() {
  const docs = await getAllDocs();
  return docs.map(doc => ({ slug: doc.slug }));
}
```

---

## API Rate Limiting

### 1. Implementation with Upstash

```typescript
// src/lib/rate-limit.ts
import { Redis } from '@upstash/redis';
import { NextRequest, NextResponse } from 'next/server';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

interface RateLimitConfig {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

export async function rateLimit(
  request: NextRequest,
  config: RateLimitConfig = { windowMs: 60000, max: 100 }
): Promise<{ success: boolean; remaining: number; reset: number }> {
  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  const key = `${config.keyPrefix || 'ratelimit'}:${ip}`;

  const current = await redis.incr(key);

  if (current === 1) {
    await redis.pexpire(key, config.windowMs);
  }

  const ttl = await redis.pttl(key);
  const remaining = Math.max(0, config.max - current);

  return {
    success: current <= config.max,
    remaining,
    reset: Math.ceil(ttl / 1000),
  };
}
```

### 2. Rate Limit Tiers

| Endpoint Type | Rate Limit | Window |
|---------------|------------|--------|
| Public API | 100 req | 1 min |
| Auth endpoints | 10 req | 1 min |
| Lead creation | 50 req | 1 min |
| Email sending | 20 req | 1 min |
| Webhooks | 200 req | 1 min |

---

## Load Balancing

### 1. Vercel Automatic Scaling

Vercel provides automatic horizontal scaling:
- Serverless functions scale automatically
- Edge functions for global distribution
- Automatic failover

### 2. Edge Functions for Global Performance

```typescript
// src/app/api/leads/route.ts
export const runtime = 'edge'; // Use edge runtime for faster response

import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // This runs on the edge, closer to users
  // ...
}
```

### 3. Regional Distribution

Configure in `vercel.json`:

```json
{
  "functions": {
    "src/app/api/**": {
      "memory": 1024,
      "maxDuration": 10
    }
  },
  "regions": ["iad1", "sfo1", "fra1", "sin1"]
}
```

---

## Monitoring & Observability

### 1. Vercel Analytics

Enable in `vercel.json`:

```json
{
  "analytics": true
}
```

### 2. Error Tracking with Sentry

```bash
npm install @sentry/nextjs
```

```typescript
// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
});
```

### 3. Custom Metrics

```typescript
// src/lib/metrics.ts
export function trackApiLatency(endpoint: string, duration: number) {
  // Send to analytics service
  console.log(`[METRIC] ${endpoint}: ${duration}ms`);
}

export function trackQueueSize(queue: string, size: number) {
  console.log(`[METRIC] Queue ${queue}: ${size} jobs`);
}
```

---

## Cost Optimization

### 1. Database Costs

- Use read replicas for heavy queries
- Implement query result caching
- Archive old data to cold storage

### 2. Compute Costs

- Use edge functions for simple operations
- Queue heavy operations for off-peak processing
- Implement request coalescing

### 3. Third-Party Services

| Service | Free Tier | Paid Alternative |
|---------|-----------|------------------|
| Supabase | 500MB DB | Supabase Pro ($25/mo) |
| Upstash Redis | 10K commands/day | Upstash Pay-as-you-go |
| Resend | 100 emails/day | Resend Pro ($20/mo) |
| Vercel | 100GB bandwidth | Vercel Pro ($20/mo) |

---

## Quick Wins Checklist

- [x] Connection pooling enabled (Supabase)
- [x] BullMQ installed for queues
- [x] Upstash Redis installed for caching
- [ ] Implement rate limiting
- [ ] Add database indexes
- [ ] Set up error tracking (Sentry)
- [ ] Configure edge functions for hot paths
- [ ] Implement response caching
- [ ] Set up monitoring dashboards
- [ ] Configure CDN caching headers

---

## Implementation Priority

### Phase 1: Immediate (Week 1)
1. Add database indexes
2. Implement rate limiting
3. Set up error tracking

### Phase 2: Short-term (Week 2-3)
4. Implement Redis caching
5. Move email sending to BullMQ
6. Add API response caching

### Phase 3: Medium-term (Month 2)
7. Set up monitoring dashboards
8. Configure edge functions
9. Implement queue-based enrichment

### Phase 4: Long-term (Month 3+)
10. Multi-region deployment
11. Read replicas
12. Advanced caching strategies