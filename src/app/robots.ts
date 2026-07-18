import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * robots.txt generator.
 *
 * Goals:
 *  - Let general search engines (Googlebot, Bingbot) crawl public pages.
 *  - Explicitly allow major AI crawlers so the product can be surfaced and
 *    recommended in AI chat assistants.
 *  - Keep authenticated app areas and API routes out of the index, while still
 *    allowing crawl of public marketing/legal pages.
 *  - Advertise the sitemap so crawlers can discover all public URLs.
 *
 * Note: /ads.txt is a static file in /public and is always reachable at the
 * site root; it is intentionally not disallowed here so AdSense can verify it.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = [
    "/api/",
    "/monitoring", // Sentry tunnel route
    "/settings",
    "/dashboard",
    "/leads",
    "/pipeline",
    "/agents",
    "/duplicates",
    "/email-setup",
    "/auth/",
  ];

  // AI assistant crawlers we explicitly welcome.
  const aiCrawlers = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-Web",
    "anthropic-ai",
    "PerplexityBot",
    "Google-Extended",
    "Applebot-Extended",
    "CCBot",
    "Bytespider",
    "cohere-ai",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
      ...aiCrawlers.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow,
      })),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
