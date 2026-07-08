# Web Crawling Tools for LeadFlowX AI Agents

## Overview
This document compares web crawling tools for AI-powered lead enrichment. The goal is to extract company info, tech stack, recent news, and buying signals from websites, LinkedIn, and other sources.

---

## Tool 1: Crawl4AI (Recommended)

**GitHub:** https://github.com/unclecode/crawl4ai  
**Stars:** 15k+  
**License:** MIT  
**Language:** Python

### What it does
- Async web crawler designed for LLMs
- Converts web pages to clean Markdown
- Bypasses basic bot detection
- Supports JavaScript rendering
- Extracts structured data

### Features
- ✅ Fast async crawling
- ✅ JavaScript rendering (Playwright under the hood)
- ✅ Markdown output (perfect for LLMs)
- ✅ CSS/XPath selectors
- ✅ Session management (cookies, headers)
- ✅ Proxy support
- ✅ Rate limiting
- ✅ Free and open source

### Limitations
- ❌ Python only (need to run as separate service)
- ❌ Basic bot detection bypass (not advanced)
- ❌ No built-in proxy rotation
- ❌ Can't handle complex CAPTCHAs

### Installation
```bash
pip install crawl4ai
```

### Usage
```python
from crawl4ai import AsyncWebCrawler

async with AsyncWebCrawler() as crawler:
    result = await crawler.arun(url="https://example.com")
    print(result.markdown)  # Clean markdown for LLM
```

### Integration with LeadFlowX
- Run as separate Python service (FastAPI)
- Next.js calls Python service via HTTP
- Python service returns markdown to Next.js
- Next.js sends markdown to AI for analysis

---

## Tool 2: Playwright with Stealth Plugin

**GitHub:** https://github.com/berstend/puppeteer-extra/tree/master/packages/puppeteer-extra-plugin-stealth  
**Stars:** 10k+ (puppeteer-extra)  
**License:** MIT  
**Language:** Node.js / Python

### What it does
- Browser automation with anti-detection
- Mimics real user behavior
- Bypasses most bot detection systems

### Features
- ✅ Full browser automation
- ✅ Stealth mode (bypasses Cloudflare, DataDome, etc.)
- ✅ JavaScript rendering
- ✅ Cookie/session management
- ✅ Proxy support
- ✅ Works with Node.js and Python

### Limitations
-  Slower than HTTP-based crawlers
- ❌ Requires browser installation (Chromium)
- ❌ Can still be detected by advanced systems
- ❌ Resource intensive (runs full browser)

### Installation (Node.js)
```bash
npm install playwright puppeteer-extra puppeteer-extra-plugin-stealth
```

### Usage
```typescript
import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

chromium.use(StealthPlugin());

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('https://example.com');
const content = await page.content();
```

### Integration with LeadFlowX
- Can run directly in Next.js (server-side)
- Or run as separate service
- Returns HTML/markdown to AI

---

## Tool 3: Jina Reader API

**Website:** https://jina.ai/reader/  
**Type:** Commercial API  
**Pricing:** Free tier (1,000 requests/month), then pay-per-use

### What it does
- Converts any URL to clean, LLM-ready text
- Handles JavaScript rendering
- Bypasses bot detection
- Returns markdown or structured data

### Features
- ✅ Simple API (just prepend `https://r.jina.ai/` to URL)
- ✅ Clean markdown output
- ✅ Handles JavaScript
- ✅ Bypasses basic bot detection
- ✅ No setup required
- ✅ Works with any URL

### Limitations
- ❌ Paid service (free tier is limited)
- ❌ Rate limits on free tier
- ❌ Less control over crawling behavior
- ❌ Dependency on third-party service

### Usage
```bash
curl https://r.jina.ai/https://example.com
```

### Integration with LeadFlowX
- Simplest integration (just HTTP request)
- No separate service needed
- Good for MVP / testing

---

## Tool 4: Scrapy + Playwright

**GitHub:** https://github.com/scrapy/scrapy-playwright  
**Stars:** 5k+  
**License:** BSD  
**Language:** Python

### What it does
- Full-featured web scraping framework
- Playwright integration for JavaScript rendering
- Middleware system for proxies, retries, etc.

### Features
- ✅ Highly customizable
- ✅ Middleware system
- ✅ Proxy rotation
- ✅ Rate limiting
- ✅ Data pipelines
- ✅ JavaScript rendering

### Limitations
- ❌ Python only
- ❌ Steep learning curve
- ❌ Overkill for simple use cases
- ❌ Requires maintenance

### Installation
```bash
pip install scrapy scrapy-playwright
```

---

## Tool 5: Firecrawl

**GitHub:** https://github.com/mendableai/firecrawl  
**Stars:** 8k+  
**License:** MIT  
**Type:** Self-hosted or Cloud API

### What it does
- Crawls and converts websites to markdown
- Designed specifically for LLM applications
- Handles JavaScript rendering
- Bypasses bot detection

### Features
- ✅ Markdown output
- ✅ JavaScript rendering
- ✅ Bot detection bypass
- ✅ Self-hostable
- ✅ Cloud API available
- ✅ Webhook support

### Limitations
-  Cloud API is paid
- ❌ Self-hosted requires infrastructure
- ❌ Newer project (less mature)

### Usage (Cloud API)
```bash
curl -X POST https://api.firecrawl.dev/v1/scrape \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

---

## Tool 6: Bright Data / ScraperAPI (Commercial)

**Type:** Commercial proxy/scraping services  
**Pricing:** Pay-per-use

### What they do
- Proxy networks with millions of IPs
- Built-in bot detection bypass
- CAPTCHA solving
- JavaScript rendering

### Features
- ✅ Highest success rate
- ✅ Proxy rotation (millions of IPs)
- ✅ CAPTCHA solving
- ✅ JavaScript rendering
- ✅ Geo-targeting

### Limitations
- ❌ Expensive at scale
-  Dependency on third-party
- ❌ Overkill for most use cases

---

## Recommendation for LeadFlowX

### For MVP / Testing
**Use Jina Reader API**
- Simplest integration (just HTTP request)
- No setup required
- Free tier for testing
- Good enough for basic enrichment

### For Production (Phase 1)
**Use Crawl4AI (self-hosted)**
- Free and open source
- Good balance of features and complexity
- Can run as separate service
- Markdown output perfect for LLMs

### For Production (Phase 2)
**Add Playwright Stealth for difficult sites**
- Use when Crawl4AI fails (LinkedIn, gated content)
- Run as fallback crawler
- More resource intensive but more powerful

### For Enterprise (Phase 3)
**Add Bright Data / ScraperAPI**
- For high-value leads where success rate matters
- Handles CAPTCHAs and advanced bot detection
- Worth the cost for enterprise customers

---

## Architecture for LeadFlowX

```
┌─────────────────────────────────────────────────────────────┐
│  LeadFlowX Next.js App                                       │
│                                                              │
│  ┌──────────────┐                                           │
│  │ AI Agent     │                                           │
│  │ (Enrichment) │                                           │
│  └─────────────┘                                           │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Crawler Service (Python FastAPI or Node.js)         │  │
│  │                                                       │  │
│  │  1. Try Jina Reader API (fast, simple)               │  │
│  │  2. If fails, try Crawl4AI (self-hosted)            │  │
│  │  3. If fails, try Playwright Stealth (heavy)        │  │
│  │  4. If fails, try Bright Data (paid, last resort)   │  │
│  │                                                       │  │
│  │  Returns: Clean markdown + metadata                  │  │
│  └──────────────────────────────────────────────────────  │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────┐                                           │
│  │ AI analyzes  │                                           │
│  │ markdown     │                                           │
│  └──────────────┘                                           │
└─────────────────────────────────────────────────────────────┘
```

---

## LinkedIn Scraping (Special Case)

LinkedIn has aggressive bot detection. Options:

### Option 1: LinkedIn API (Official)
- Requires LinkedIn Partner Program approval
- Very restrictive
- Not practical for most use cases

### Option 2: Playwright Stealth + User Session
- User logs in via browser automation
- Session cookies stored
- Scrapes using authenticated session
- **Risk:** Account can be banned

### Option 3: Third-party LinkedIn APIs
- **Proxycurl** - $0.01-0.10 per profile
- **Phantombuster** - $69/month
- **Apollo.io API** - Free tier available
- **Lusha** - Pay per credit

### Recommendation
**Use third-party LinkedIn APIs for production**
- Avoid account bans
- More reliable
- Worth the cost for B2B CRM

---

## Implementation Priority

1. **Week 1**: Integrate Jina Reader API (quick win)
2. **Week 2**: Set up Crawl4AI service (self-hosted)
3. **Week 3**: Add Playwright Stealth for difficult sites
4. **Week 4**: Integrate third-party LinkedIn API (Proxycurl or Apollo)
5. **Month 2**: Add Bright Data for enterprise customers

---

## Legal Considerations

- **Terms of Service**: Check each website's ToS before scraping
- **Rate Limiting**: Respect rate limits to avoid IP bans
- **Personal Data**: Be careful with PII (GDPR, CCPA compliance)
- **LinkedIn**: Explicitly prohibits scraping in ToS
- **Public vs Private**: Only scrape publicly accessible data
- **Robots.txt**: Respect robots.txt when possible
