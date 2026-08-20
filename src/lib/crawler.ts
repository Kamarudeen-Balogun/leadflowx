/**
 * Web Crawler Client — single-attempt with immediate fallback
 * No retry loops on Modal to control costs. One shot, then fallback.
 */

import { safeFetch } from "./safe-fetch";

const MODAL_CRAWLER_URL = process.env.MODAL_CRAWLER_URL || "http://localhost:8000";
// Deep research runs inside a single synchronous request bounded by Vercel's
// 60s function cap (see vercel.json + enrichLead's deadline budget). A crawl
// that can't finish in ~18s isn't viable in that window, so bound Modal tightly
// and fall back to a fast direct fetch rather than blow the request budget.
const MODAL_TIMEOUT_MS = 18000; // 18s — hard ceiling for a Modal crawl attempt
const FALLBACK_TIMEOUT_MS = 12000; // 12s for the direct-fetch fallback

export interface CrawlResult {
  success: boolean;
  markdown: string;
  metadata: {
    title: string;
    description: string;
    author: string;
  };
  links: string[];
  url: string;
  word_count: number;
  error?: string;
}

export interface CrawlOptions {
  selector?: string;
  wait_for?: string;
  delay?: number;
  screenshot?: boolean;
}

/**
 * Crawl a single URL via Modal — ONE attempt only, no retries.
 * If it fails for any reason, return the error immediately.
 * The caller (smartCrawl) handles fallback to direct fetch.
 */
export async function crawlWebsite(url: string, options?: CrawlOptions): Promise<CrawlResult> {
  const emptyResult: CrawlResult = {
    success: false,
    markdown: "",
    metadata: { title: "", description: "", author: "" },
    links: [],
    url,
    word_count: 0,
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MODAL_TIMEOUT_MS);

    const response = await fetch(`${MODAL_CRAWLER_URL}/crawl`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MODAL_API_ID && {
          "X-Modal-API-ID": process.env.MODAL_API_ID,
        }),
      },
      body: JSON.stringify({ url, ...options }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const error = await response.text();
      return { ...emptyResult, error: `HTTP ${response.status}: ${error}` };
    }

    const result = await response.json();
    if (result.success && result.markdown) {
      return result;
    }

    return { ...emptyResult, error: result.error || "Empty response from Modal" };
  } catch (error: any) {
    return { ...emptyResult, error: error.message || "Failed to connect to Modal crawler" };
  }
}

/**
 * Fallback: Try to get basic info about a company using public APIs
 * Used when Modal crawler fails completely
 */
export async function fallbackCompanyResearch(company: string, domain?: string): Promise<CrawlResult> {
  const emptyResult: CrawlResult = {
    success: false,
    markdown: "",
    metadata: { title: "", description: "", author: "" },
    links: [],
    url: "",
    word_count: 0,
  };

  // Try direct website fetch as fallback
  const url = domain || `https://www.${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;

  try {
    // SECURITY (SEC-008): `url` derives from a user-controlled company domain,
    // so route it through the shared SSRF guard. safeFetch enforces http(s)
    // only, rejects hosts that resolve to internal / loopback / link-local /
    // cloud-metadata (169.254.169.254) addresses, refuses redirects (a 3xx must
    // not bounce us onto an internal host), and bounds the request by timeout.
    const response = await safeFetch(
      url,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; LeadFlowX/1.0)",
          "Accept": "text/html,application/xhtml+xml",
        },
      },
      { timeoutMs: FALLBACK_TIMEOUT_MS },
    );

    if (!response.ok) return emptyResult;

    const html = await response.text();

    // Extract title
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch?.[1]?.trim() || "";

    // Extract meta description
    const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i);
    const description = descMatch?.[1]?.trim() || "";

    // Extract og:description
    const ogMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    const ogDescription = ogMatch?.[1]?.trim() || "";

    // Extract visible text content (basic)
    const bodyText = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 3000);

    const markdown = [
      title && `# ${title}`,
      description && `> ${description}`,
      ogDescription && ogDescription !== description && `> ${ogDescription}`,
      "",
      bodyText,
    ].filter(Boolean).join("\n");

    return {
      success: markdown.length > 100,
      markdown,
      metadata: { title, description: description || ogDescription, author: "" },
      links: [],
      url,
      word_count: markdown.split(/\s+/).length,
    };
  } catch {
    return emptyResult;
  }
}

/**
 * Smart crawl: Try Modal once. On any failure, immediately fall back to direct fetch.
 * No retry loops — cost-conscious design.
 * If Modal is backed up (health check fails), skip Modal entirely.
 */

let modalHealthy = true; // Track Modal health to avoid hammering a backed-up service
let lastHealthCheck = 0;
const HEALTH_CHECK_INTERVAL_MS = 60000; // Check every 60s

async function checkModalHealth(): Promise<boolean> {
  const now = Date.now();
  if (now - lastHealthCheck < HEALTH_CHECK_INTERVAL_MS) return modalHealthy;

  lastHealthCheck = now;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${MODAL_CRAWLER_URL}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    modalHealthy = res.ok;
    if (!res.ok) { /* Modal health check failed — will retry next time */ }
  } catch {
    modalHealthy = false;
  }
  return modalHealthy;
}

export async function smartCrawl(url: string, company?: string): Promise<CrawlResult> {
  // Check if Modal is healthy before attempting
  const isHealthy = await checkModalHealth();

  if (isHealthy) {
    const modalResult = await crawlWebsite(url);
    if (modalResult.success && modalResult.word_count > 50) {
      return modalResult;
    }
    // Mark unhealthy if Modal failed — avoid hammering it
    modalHealthy = false;
    lastHealthCheck = 0; // Force re-check next time
  }

  const fallbackResult = await fallbackCompanyResearch(company || "", url);
  if (fallbackResult.success) {
    return { ...fallbackResult, error: "fallback" };
  }

  return { success: false, markdown: "", metadata: { title: "", description: "", author: "" }, links: [], url, word_count: 0, error: "Both Modal and direct fetch failed" };
}

/**
 * Crawl multiple URLs in parallel
 */
export async function crawlBatch(urls: string[], options?: CrawlOptions): Promise<CrawlResult[]> {
  try {
    const response = await fetch(`${MODAL_CRAWLER_URL}/crawl/batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MODAL_API_ID && {
          "X-Modal-API-ID": process.env.MODAL_API_ID,
        }),
      },
      body: JSON.stringify({ urls, options }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.results || [];
  } catch {
    return Promise.all(urls.map((url) => crawlWebsite(url, options)));
  }
}

/**
 * Extract company information from crawled content
 */
export function extractCompanyInfo(markdown: string) {
  const info: {
    description?: string;
    techStack?: string[];
    size?: string;
    industry?: string;
    hiring?: boolean;
    products?: string[];
  } = {};

  const lines = markdown.split("\n");

  for (const line of lines) {
    const lower = line.toLowerCase();

    // Tech stack
    if (/react|next\.?js|typescript|python|aws|kubernetes|node\.?js|postgresql|mongodb|docker|golang|rust|vue|angular|flutter|swift|kotlin/i.test(line)) {
      if (!info.techStack) info.techStack = [];
      const techs = line.match(/react|next\.?js|typescript|python|aws|kubernetes|node\.?js|postgresql|mongodb|docker|golang|rust|vue|angular|flutter|swift|kotlin/gi);
      if (techs) info.techStack.push(...techs);
    }

    // Company size
    if (/employees|team size|people|members/i.test(lower)) {
      const match = line.match(/\d+[\-–]?\d*|\d+\+?/);
      if (match) info.size = match[0];
    }

    // Industry
    if (/industry|sector|we are a|we're a|about us|what we do/i.test(lower)) {
      info.industry = line.trim().slice(0, 150);
    }

    // Hiring signals
    if (/hiring|we're hiring|join our team|open roles|careers|now hiring|apply now/i.test(lower)) {
      info.hiring = true;
    }

    // Products/services
    if (/our product|our platform|we built|we offer|our solution|our service/i.test(lower)) {
      if (!info.products) info.products = [];
      info.products.push(line.trim().slice(0, 150));
    }
  }

  // Deduplicate
  if (info.techStack) info.techStack = [...new Set(info.techStack)];
  if (info.products) info.products = [...new Set(info.products)].slice(0, 5);

  return info;
}
