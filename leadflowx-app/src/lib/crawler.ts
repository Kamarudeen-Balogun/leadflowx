/**
 * Web Crawler Client with retry logic and fallbacks
 */

const MODAL_CRAWLER_URL = process.env.MODAL_CRAWLER_URL || "http://localhost:8000";
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Crawl a single URL with retry logic
 * Retries up to 3 times with exponential backoff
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

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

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
        if (attempt < MAX_RETRIES) {
          console.log(`[Crawler] Attempt ${attempt} failed (HTTP ${response.status}), retrying...`);
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }
        return { ...emptyResult, error: `HTTP ${response.status}: ${error}` };
      }

      const result = await response.json();
      if (result.success && result.markdown) {
        return result;
      }

      if (attempt < MAX_RETRIES) {
        console.log(`[Crawler] Attempt ${attempt} returned empty, retrying...`);
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }

      return { ...emptyResult, error: result.error || "Empty response after retries" };
    } catch (error: any) {
      if (attempt < MAX_RETRIES) {
        console.log(`[Crawler] Attempt ${attempt} error: ${error.message}, retrying...`);
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }
      return { ...emptyResult, error: error.message || "Failed to connect to crawler" };
    }
  }

  return emptyResult;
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LeadFlowX/1.0)",
        "Accept": "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
      redirect: "follow",
    });

    clearTimeout(timeout);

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
 * Smart crawl: Try Modal first, fallback to direct fetch
 */
export async function smartCrawl(url: string, company?: string): Promise<CrawlResult> {
  // Try Modal crawler first
  const modalResult = await crawlWebsite(url);
  if (modalResult.success && modalResult.word_count > 50) {
    return modalResult;
  }

  // Fallback to direct fetch
  console.log(`[Crawler] Modal failed for ${url}, trying direct fetch fallback...`);
  const fallbackResult = await fallbackCompanyResearch(company || "", url);
  if (fallbackResult.success) {
    return { ...fallbackResult, error: "fallback" };
  }

  // Both failed — return whatever we have
  return modalResult.word_count > 0 ? modalResult : fallbackResult;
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
