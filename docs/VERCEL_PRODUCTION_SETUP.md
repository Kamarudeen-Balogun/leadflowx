# Vercel Production Setup Guide for LeadFlowX

This guide covers the essential steps to deploy and scale LeadFlowX on Vercel's free tier.

## 📋 Prerequisites

- Vercel account (free tier)
- GitHub repository connected
- Supabase project set up
- Sentry account (optional, for error tracking)

---

## 🚀 Initial Deployment

### 1. Connect Repository

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "Add New..." → "Project"
3. Import your GitHub repository
4. Vercel will auto-detect Next.js settings

### 2. Environment Variables

Add these environment variables in Vercel Dashboard → Settings → Environment Variables:

#### Required Variables

```bash
# Database (Supabase Connection Pooler - for queries)
DATABASE_URL="postgresql://postgres.[project-ref]:[password]@aws-1-[region].pooler.supabase.com:6543/postgres?pgbouncer=true"

# Database (Direct Connection - for migrations)
DATABASE_DIRECT_URL="postgresql://postgres.[project-ref]:[password]@aws-1-[region].pooler.supabase.com:5432/postgres"

# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://[project-ref].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SERVICE_ROLE_KEY="your-service-role-key"

# Auth
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="https://your-app.vercel.app"
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"

# Encryption
ENCRYPTION_KEY="your-32-byte-encryption-key"
API_SECRET="your-api-secret"
```

#### Optional Variables

```bash
# Sentry Error Tracking (Free: 5K errors/month)
NEXT_PUBLIC_SENTRY_DSN="https://[key]@sentry.io/[project-id]"
SENTRY_ORG="your-org"
SENTRY_PROJECT="your-project"
SENTRY_AUTH_TOKEN="your-auth-token"

# Upstash Redis (Free: 10K commands/day)
UPSTASH_REDIS_REST_URL="https://your-redis.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your-token"
```

---

## ⚡ Performance Optimizations

### 1. Database Connection Pooling

Already configured in `prisma/schema.prisma`:
- `DATABASE_URL` uses Supabase pooler (port 6543) for queries
- `DATABASE_DIRECT_URL` uses direct connection (port 5432) for migrations

This prevents connection limit issues on serverless.

### 2. Static Asset Caching

Configured in `next.config.js`:
- Images: 1 year cache
- Static files: 1 year cache
- Security headers enabled

### 3. Package Import Optimization

The following packages are optimized for faster cold starts:
- `@supabase/supabase-js`
- `@supabase/ssr`
- `lucide-react`

---

## 📊 Monitoring & Error Tracking

### Sentry Setup (Free Tier)

#### Step 1: Get Your DSN

1. Go to [sentry.io](https://sentry.io) and sign in
2. Click on your project **"javascript-nextjs"** (or create one if needed)
3. Go to **Settings** (gear icon) → **Projects** → **javascript-nextjs**
4. In the left sidebar, click **Client Keys (DSN)**
5. Copy the DSN (looks like: `https://abc123@o123456.ingest.sentry.io/1234567`)

#### Step 2: Create Auth Token

1. Go to [sentry.io/settings/account/api/auth-tokens/](https://sentry.io/settings/account/api/auth-tokens/)
2. Click **Create Auth Token**
3. Give it a name (e.g., "Vercel Deploy")
4. Select these permissions:
   - ✅ **project:read** - Read project data
   - ✅ **project:write** - Write project data (for releasing)
   - ✅ **project:releases** - Manage releases (for source maps)
   - ✅ **org:read** - Read org data
5. Click **Create Token**
6. Copy the token immediately (you won't see it again!)

#### Step 3: Add Environment Variables

Add these in Vercel Dashboard → Settings → Environment Variables:
   - `NEXT_PUBLIC_SENTRY_DSN` - Your DSN from Step 1
   - `SENTRY_ORG` - Your org slug (e.g., "leadflowx")
   - `SENTRY_PROJECT` - Your project slug (e.g., "javascript-nextjs")
   - `SENTRY_AUTH_TOKEN` - Your auth token from Step 2

Sentry config files are already set up:
- `sentry.client.config.ts` - Browser error tracking
- `sentry.server.config.ts` - Server error tracking
- `sentry.edge.config.ts` - Edge runtime tracking

### Vercel Analytics

Enable in Vercel Dashboard:
1. Go to your project → Analytics
2. Enable Web Analytics (free)
3. Add the Analytics component to your layout

---

## 🔒 Security Checklist

### Headers (Pre-configured)

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`

### Additional Recommendations

1. **Enable Vercel Password Protection** for preview deployments
2. **Set up branch protection** in GitHub
3. **Enable Supabase RLS** (Row Level Security) policies
4. **Use environment groups** in Vercel for different environments

---

## 🔄 Deployment Settings

### Build Settings

Vercel auto-detects these from `package.json`:
- Build Command: `next build`
- Output Directory: `.next`
- Install Command: `npm install`

### Function Configuration

For better performance on free tier:

```json
// vercel.json (already configured)
{
  "functions": {
    "src/app/api/**/*.ts": {
      "memory": 1024,
      "maxDuration": 10
    }
  }
}
```

---

## 📈 Scaling Limits (Free Tier)

| Resource | Limit |
|----------|-------|
| Bandwidth | 100GB/month |
| Serverless Function Executions | 100GB/month |
| Build Minutes | 6000/month |
| Concurrent Builds | 1 |
| Team Members | 1 |

### Tips to Stay Within Limits

1. **Optimize images** - Use Next.js Image component
2. **Use static generation** where possible
3. **Implement client-side caching** for API responses
4. **Minimize API calls** - Batch operations when possible

---

## 🚨 Troubleshooting

### Common Issues

#### Database Connection Errors

```
Error: Can't reach database server
```

**Solution**: 
- Verify `DATABASE_URL` uses pooler (port 6543)
- Check Supabase project isn't paused

#### Build Failures

```
Error: Prisma schema could not be loaded
```

**Solution**:
- Ensure `DATABASE_DIRECT_URL` is set
- Run `npx prisma generate` in build

#### Cold Start Issues

**Solution**:
- Use `optimizePackageImports` in `next.config.js`
- Keep functions small and focused
- Use edge runtime where possible (limited Prisma support)

---

## 📝 Post-Deployment Checklist

- [ ] Verify all environment variables are set
- [ ] Test authentication flow
- [ ] Check database connections
- [ ] Verify Sentry is receiving errors (if configured)
- [ ] Test API endpoints
- [ ] Enable Vercel Analytics
- [ ] Set up deployment notifications
- [ ] Configure custom domain (if applicable)
- [ ] Review function logs for errors

---

## 🔗 Useful Links

- [Vercel Documentation](https://vercel.com/docs)
- [Next.js on Vercel](https://nextjs.org/docs/deployment)
- [Supabase Connection Pooling](https://supabase.com/docs/guides/database/connecting-to-postgres#connection-pooler)
- [Sentry Next.js SDK](https://docs.sentry.io/platforms/javascript/guides/nextjs/)

---

## 💡 Pro Tips

1. **Use Vercel CLI** for local development with production environment:
   ```bash
   vercel env pull .env.local
   ```

2. **Monitor function duration** in Vercel dashboard to identify slow endpoints

3. **Use ISR (Incremental Static Regeneration)** for semi-dynamic pages

4. **Enable Preview Deployments** for testing before production

5. **Set up deployment protection** to prevent unauthorized access