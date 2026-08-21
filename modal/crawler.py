"""
LeadFlowX Web Crawler Service - Hosted on Modal
Runs Crawl4AI for intelligent web scraping with bot detection bypass
"""

import modal
import json
from typing import Optional

# Create Modal app
app = modal.App("leadflowx-crawler")

# Define the image with dependencies.
#
# fastapi + pydantic are REQUIRED: the @modal.asgi_app() web_app below imports
# them directly. Without them the web container crash-loops with
# ModuleNotFoundError("No module named 'fastapi'") and every HTTP request hangs
# with no response (verified against the live deployment).
#
# Playwright's Chromium binary and its OS libraries must also be baked into the
# image — `pip install playwright` only installs the Python package, not the
# browser — or crawl4ai cannot launch a browser at crawl time.
image = (
    modal.Image.debian_slim()
    .pip_install(
        "crawl4ai",
        "playwright",
        "beautifulsoup4",
        "httpx",
        "fastapi",
        "pydantic",
    )
    .run_commands(
        "apt-get update -y",
        "playwright install-deps chromium",
        "playwright install chromium",
    )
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
    from bs4 import BeautifulSoup
    import inspect

    try:
        # Build the run config defensively. crawl4ai's CrawlerRunConfig signature
        # has changed across releases (notably `content_filter` was removed), so
        # only pass kwargs the INSTALLED version accepts — an unknown kwarg
        # otherwise hard-fails EVERY crawl with a TypeError (observed live:
        # "CrawlerRunConfig.__init__() got an unexpected keyword argument
        # 'content_filter'").
        try:
            supported = set(inspect.signature(CrawlerRunConfig.__init__).parameters)
        except (TypeError, ValueError):
            supported = set()

        desired = {
            "word_count_threshold": 100,
            "exclude_external_links": True,
            "exclude_social_media_links": True,
            "delay_before_return_html": 2.0,
        }

        # Boilerplate pruning is optional — attach it via the markdown generator
        # only when this version exposes one; otherwise raw markdown is fine.
        try:
            from crawl4ai.content_filter_strategy import PruningContentFilter
            from crawl4ai.markdown_generation_strategy import DefaultMarkdownGenerator
            if "markdown_generator" in supported:
                desired["markdown_generator"] = DefaultMarkdownGenerator(
                    content_filter=PruningContentFilter()
                )
        except Exception:
            pass

        # Caller-supplied options
        if options:
            if options.get("selector"):
                desired["css_selector"] = options["selector"]
            if options.get("wait_for"):
                desired["wait_for"] = options["wait_for"]
            if options.get("delay"):
                desired["delay_before_return_html"] = options["delay"]

        cfg_kwargs = {k: v for k, v in desired.items() if not supported or k in supported}
        config = CrawlerRunConfig(**cfg_kwargs)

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

            # Extract metadata — defensively, so a missing tag/attribute (e.g. a
            # <meta name="description"> with no content=, or a None title.string)
            # can't raise and fail the whole crawl. Keep whatever we can gather.
            soup = BeautifulSoup(result.html, "html.parser")
            metadata = {"title": "", "description": "", "author": ""}
            try:
                if soup.title and soup.title.string:
                    metadata["title"] = str(soup.title.string).strip()
                desc = soup.find("meta", {"name": "description"})
                if desc and desc.get("content"):
                    metadata["description"] = str(desc.get("content")).strip()
                author = soup.find("meta", {"name": "author"})
                if author and author.get("content"):
                    metadata["author"] = str(author.get("content")).strip()
            except Exception:
                pass  # partial metadata is fine — the markdown is what matters

            # Extract links (same defensive stance — never let a stray href kill the run)
            links = []
            try:
                for a in soup.find_all("a", href=True):
                    href = a.get("href")
                    if isinstance(href, str) and href.startswith("http"):
                        links.append(href)
            except Exception:
                pass

            # crawl4ai 0.9.x returns markdown as a str, a str SUBCLASS
            # (StringCompatibleMarkdown), or a MarkdownGenerationResult. Coerce to
            # a PLAIN str: a str subclass fails to UNPICKLE across the Modal
            # boundary ("'str' object has no attribute 'raw_markdown'"), and an
            # object isn't JSON-safe. Prefer pruned (fit) markdown when present.
            raw_md = result.markdown
            md = (
                getattr(raw_md, "fit_markdown", None)
                or getattr(raw_md, "raw_markdown", None)
                or (raw_md if isinstance(raw_md, str) else "")
            )
            markdown = str(md) if md else ""

            return {
                "success": True,
                "markdown": markdown,
                "metadata": metadata,
                "links": links[:50],  # Limit to 50 links
                "url": url,
                "word_count": len(markdown.split()),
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

    # Crawl all URLs in parallel. Use .remote.aio() — the async variant that
    # returns an awaitable. Plain .remote() on an async Modal function RUNS it and
    # returns the value, so awaiting/gathering it would blow up on a plain list.
    tasks = [crawl_url.remote.aio(url, options) for url in urls]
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

        # .remote.aio() returns an awaitable; plain .remote() would return the
        # dict itself, so `await` on it would raise "object dict can't be used in
        # 'await'" — the bug that made every /crawl request 500.
        result = await crawl_url.remote.aio(request.url, options)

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

        results = await crawl_batch.remote.aio(urls, options)
        return {"results": results}

    @app.get("/health")
    async def health():
        return {"status": "healthy", "service": "leadflowx-crawler"}

    return app
