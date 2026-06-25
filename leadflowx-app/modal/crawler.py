"""
LeadFlowX Web Crawler Service - Hosted on Modal
Runs Crawl4AI for intelligent web scraping with bot detection bypass
"""

import modal
import json
from typing import Optional

# Create Modal app
app = modal.App("leadflowx-crawler")

# Define the image with dependencies
image = modal.Image.debian_slim().pip_install(
    "crawl4ai",
    "playwright",
    "beautifulsoup4",
    "httpx",
)

# Volume for caching
cache_volume = modal.Volume.from_name("crawler-cache", create_if_missing=True)

@app.function(
    image=image,
    volumes={"/cache": cache_volume},
    timeout=300,  # 5 minute timeout
    memory=1024,  # 1GB RAM
)
async def crawl_url(url: str, options: Optional[dict] = None) -> dict:
    """
    Crawl a URL and return clean markdown + metadata

    Args:
        url: The URL to crawl
        options: Optional dict with:
            - selector: CSS selector to extract specific content
            - wait_for: Element to wait for before extracting
            - delay: Delay in seconds before extracting
            - screenshot: Whether to take a screenshot
            - headers: Custom headers to send

    Returns:
        dict with:
            - markdown: Clean markdown content
            - metadata: Page metadata (title, description, etc.)
            - links: List of links found on the page
            - success: Boolean indicating success
            - error: Error message if failed
    """
    from crawl4ai import AsyncWebCrawler, CrawlerRunConfig
    from crawl4ai.content_filter_strategy import PruningContentFilter
    from bs4 import BeautifulSoup
    import asyncio

    try:
        # Configure crawler
        config = CrawlerRunConfig(
            delay_before_return_html=2.0,  # Wait for dynamic content
            word_count_threshold=100,  # Minimum word count
            content_filter=PruningContentFilter(),  # Remove boilerplate
            exclude_external_links=True,
            exclude_social_media_links=True,
        )

        # Add custom options
        if options:
            if options.get("selector"):
                config.css_selector = options["selector"]
            if options.get("wait_for"):
                config.wait_for = options["wait_for"]
            if options.get("delay"):
                config.delay_before_return_html = options["delay"]

        # Run crawler
        async with AsyncWebCrawler() as crawler:
            result = await crawler.arun(url=url, config=config)

            if not result.success:
                return {
                    "success": False,
                    "error": result.error_message or "Crawling failed",
                    "markdown": "",
                    "metadata": {},
                    "links": [],
                }

            # Extract metadata
            soup = BeautifulSoup(result.html, "html.parser")
            metadata = {
                "title": soup.title.string if soup.title else "",
                "description": soup.find("meta", {"name": "description"})["content"] if soup.find("meta", {"name": "description"}) else "",
                "author": soup.find("meta", {"name": "author"})["content"] if soup.find("meta", {"name": "author"}) else "",
            }

            # Extract links
            links = [a.get("href") for a in soup.find_all("a", href=True) if a.get("href").startswith("http")]

            return {
                "success": True,
                "markdown": result.markdown or "",
                "metadata": metadata,
                "links": links[:50],  # Limit to 50 links
                "url": url,
                "word_count": len(result.markdown.split()) if result.markdown else 0,
            }

    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "markdown": "",
            "metadata": {},
            "links": [],
        }


@app.function(
    image=image,
    volumes={"/cache": cache_volume},
    timeout=600,  # 10 minute timeout for batch crawling
)
async def crawl_batch(urls: list[str], options: Optional[dict] = None) -> list[dict]:
    """
    Crawl multiple URLs in parallel

    Args:
        urls: List of URLs to crawl
        options: Options to pass to each crawl

    Returns:
        List of crawl results
    """
    import asyncio

    # Crawl all URLs in parallel
    tasks = [crawl_url.remote(url, options) for url in urls]
    results = await asyncio.gather(*tasks)

    return results


@app.local_entrypoint()
def main():
    """Test the crawler locally"""
    url = "https://example.com"
    print(f"Crawling {url}...")

    result = crawl_url.remote(url)

    if result["success"]:
        print(f"✓ Successfully crawled {url}")
        print(f"Title: {result['metadata'].get('title', 'N/A')}")
        print(f"Word count: {result['word_count']}")
        print(f"\nFirst 500 chars of markdown:")
        print(result["markdown"][:500])
    else:
        print(f"✗ Failed to crawl {url}")
        print(f"Error: {result['error']}")


# FastAPI endpoint for HTTP access
@app.function(image=image)
@modal.asgi_app()
def web_app():
    """FastAPI web endpoint for the crawler service"""
    from fastapi import FastAPI, HTTPException
    from pydantic import BaseModel
    from typing import Optional

    app = FastAPI(title="LeadFlowX Crawler API")

    class CrawlRequest(BaseModel):
        url: str
        selector: Optional[str] = None
        wait_for: Optional[str] = None
        delay: Optional[float] = 2.0
        screenshot: Optional[bool] = False

    @app.post("/crawl")
    async def crawl_endpoint(request: CrawlRequest):
        """Crawl a single URL"""
        options = {
            "selector": request.selector,
            "wait_for": request.wait_for,
            "delay": request.delay,
        }

        result = await crawl_url.remote(request.url, options)

        if not result["success"]:
            raise HTTPException(status_code=500, detail=result["error"])

        return result

    @app.post("/crawl/batch")
    async def crawl_batch_endpoint(request: dict):
        """Crawl multiple URLs"""
        urls = request.get("urls", [])
        options = request.get("options", {})

        if not urls:
            raise HTTPException(status_code=400, detail="urls array is required")

        results = await crawl_batch.remote(urls, options)
        return {"results": results}

    @app.get("/health")
    async def health():
        return {"status": "healthy", "service": "leadflowx-crawler"}

    return app
