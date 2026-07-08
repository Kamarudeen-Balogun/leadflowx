# Modal Crawler Deployment

This directory contains the Modal deployment configuration for the LeadFlowX web crawler service.

## What is Modal?

Modal is a serverless cloud platform that lets you run code in the cloud without managing infrastructure. Perfect for:
- Heavy computation (web crawling, AI processing)
- Sporadic workloads (only pay when running)
- GPU workloads (future AI model hosting)

## Setup

### 1. Install Modal CLI

```bash
pip install modal
modal setup
```

### 2. Deploy the Crawler Service

```bash
cd modal
modal deploy crawler.py
```

This will:
- Create a Modal app called "leadflowx-crawler"
- Deploy the FastAPI web endpoint
- Give you a public URL like: `https://kamarudeen-balogun--leadflowx-crawler-crawl.modal.run`

### 3. Update Environment Variables

Add the Modal endpoint URL to your `.env`:

```env
MODAL_CRAWLER_URL="https://your-username--leadflowx-crawler-crawl.modal.run"
MODAL_API_ID="your-modal-api-id"
MODAL_API_SECRET="your-modal-api-secret"
```

### 4. Test the Deployment

```bash
# Test health endpoint
curl https://your-username--leadflowx-crawler-crawl.modal.run/health

# Test crawling
curl -X POST https://your-username--leadflowx-crawler-crawl.modal.run/crawl \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

## Usage from Next.js

The AI agent will call the Modal endpoint instead of running crawlers locally:

```typescript
// src/lib/crawler.ts
const MODAL_URL = process.env.MODAL_CRAWLER_URL;

export async function crawlWebsite(url: string) {
  const response = await fetch(`${MODAL_URL}/crawl`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

  return await response.json();
}
```

## Pricing

Modal pricing (as of 2025):
- **Free tier**: 1,000 GB-hours/month, 100 GPU-hours/month
- **Pay-as-you-go**: $0.0001/second for CPU, $0.001/second for GPU
- **Estimated cost**: ~$5-10/month for typical CRM usage (100-500 crawls/day)

## Benefits

1. **No local resource usage** - Crawling happens in the cloud
2. **Automatic scaling** - Handles multiple crawls in parallel
3. **Persistent caching** - Volumes cache crawled content
4. **Bot detection bypass** - Playwright with stealth mode
5. **Cost effective** - Only pay for actual usage

## Development

### Local Testing

```bash
# Run locally without deploying
cd modal
modal run crawler.py

# Test with specific URL
modal run crawler.py --url https://example.com
```

### Updating the Service

After making changes to `crawler.py`:

```bash
modal deploy crawler.py
```

Modal will automatically update the running service.

## Monitoring

View logs and metrics in the Modal dashboard:
https://modal.com/apps/your-username/leadflowx-crawler

## Troubleshooting

### Crawl fails with timeout
- Increase timeout in `@app.function(timeout=...)`
- Check if the website is blocking requests

### High memory usage
- Increase memory in `@app.function(memory=...)`
- Reduce concurrent crawls

### Bot detection
- Add more delays in crawler config
- Use residential proxies (add to options)
