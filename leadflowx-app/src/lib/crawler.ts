/**
 * Web Crawler Client
 * Calls Modal-hosted crawler service for intelligent web scraping
 */

const MODAL_CRAWLER_URL = process.env.MODAL_CRAWLER_URL || "http://localhost:8000";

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
 * Crawl a single URL using Modal-hosted service
 */
export async function crawlWebsite(url: string, options?: CrawlOptions): Promise<CrawlResult> {
  try {
    const response = await fetch(`${MODAL_CRAWLER_URL}/crawl`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MODAL_API_ID && {
          "X-Modal-API-ID": process.env.MODAL_API_ID,
        }),
      },
      body: JSON.stringify({
        url,
        ...options,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return {
        success: false,
        markdown: "",
        metadata: { title: "", description: "", author: "" },
        links: [],
        url,
        word_count: 0,
        error: `HTTP ${response.status}: ${error}`,
      };
    }

    const result = await response.json();
    return result;
  } catch (error: any) {
    return {
      success: false,
      markdown: "",
      metadata: { title: "", description: "", author: "" },
      links: [],
      url,
      word_count: 0,
      error: error.message || "Failed to connect to crawler service",
    };
  }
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
  } catch (error) {
    // Fallback: crawl sequentially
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
  } = {};

  // Look for common patterns
  const lines = markdown.split("\n");

  for (const line of lines) {
    // Tech stack mentions
    if (/react|next\.js|typescript|python|aws|kubernetes/i.test(line)) {
      if (!info.techStack) info.techStack = [];
      const techs = line.match(/react|next\.js|typescript|python|aws|kubernetes|node\.js|postgresql|mongodb/gi);
      if (techs) info.techStack.push(...techs);
    }

    // Company size
    if (/employees|team size|people/i.test(line)) {
      const match = line.match(/\d+[\-–]?\d*|\d+\+?/);
      if (match) info.size = match[0];
    }

    // Industry
    if (/industry|sector|we are a/i.test(line)) {
      info.industry = line.trim().slice(0, 100);
    }
  }

  // Deduplicate tech stack
  if (info.techStack) {
    info.techStack = [...new Set(info.techStack)];
  }

  return info;
}
