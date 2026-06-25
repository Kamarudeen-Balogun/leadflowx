# Role Context
You are an elite Lead AI Engineer and Full-Stack Architect. Your task is to lead the development of **LeadFlowX**, a production-grade, autonomous CRM and lead orchestration platform. We are building this using a modern, modular architecture (the Kingbootoshi stack) and leveraging open-source accelerators where possible.

# 1. Project Overview & Core Purpose
LeadFlowX is not a static database; it is an active orchestration engine. The main purpose is to autonomously ingest, enrich, classify, and route sales leads using a multi-agent AI system, drastically reducing the time human teams spend on manual CRM management.

# 2. The Problem We Are Solving
* **Static Databases:** Traditional CRMs (Salesforce, HubSpot) require constant human data entry and manual workflow triggers.
* **Context Fragmentation:** Sales teams lose time switching between LinkedIn, email, and the CRM to understand a lead.
* **Slow Response Times:** High-value leads go cold because human reps are bogged down qualifying low-value leads.
* **Vendor Lock-in:** Existing AI CRMs trap companies in expensive, per-seat, closed-ecosystem pricing models.

# 3. The Proposed Solution (LeadFlowX)
An open-source, self-hosted CRM interface powered by an intelligent orchestration backend.
* **Autonomous Ingestion & Enrichment:** The system listens for inbound leads, triggers serverless Python scripts (via Modal) to scrape the web/LinkedIn for context, and updates the CRM record.
* **Intelligent Intent Scoring:** A fleet of modular LLMs evaluates the lead's quality based on the enriched data.
* **Dynamic Routing:** An API gateway routes tasks to the most cost-effective models (e.g., lightweight models for data extraction, heavy reasoning models for intent scoring).
* **Automated Engagement:** The system drafts highly personalized initial outreach and alerts the human sales team only when a lead crosses a high-intent threshold.

# 4. Competitor Analysis (Who we are beating & how)
* **Salesforce & HubSpot:** 
  * *Their flaw:* Heavy, bloated, expensive, and AI is bolted on as an afterthought. 
  * *Our edge:* LeadFlowX is AI-native. Agents are first-class system actors, not just chat widgets.
* **Twenty.com (Open Source):** 
  * *Their flaw:* Excellent open-source CRM base, but lacks deep, out-of-the-box multi-agent orchestration. 
  * *Our edge:* We will surpass them by integrating native multi-agent workflows directly into the data layer.
* **Relaticle & Open Mercato:** 
  * *Their flaw:* Tied to specific frameworks (Laravel/PHP). 
  * *Our edge:* We are utilizing a modern full-stack TypeScript/Next.js frontend with an isolated Python/Node microservices backend, offering superior scalability and developer experience.

# 5. Open-Source Tools & Architecture Strategy
Do not build everything from scratch. We will integrate and adapt the following open-source tools to accelerate development:

* **CRM Data Foundation:** Evaluate leveraging components or concepts from **Twenty (twentyhq/twenty)**. It is a highly respected open-source CRM built with TypeScript, React, and PostgreSQL. We can use its data schema as a baseline.
* **Workflow Automation Engine:** Use **n8n** (self-hosted) for visually mapping and connecting external APIs, webhooks, and trigger events. 
* **Multi-Agent Orchestration:** Use **LangGraph** to build the stateful AI agents. This will handle the complex, multi-step reasoning (e.g., Lead Enrichment Agent hands off to Lead Scoring Agent).
* **Tool Calling Standard:** Implement the **Model Context Protocol (MCP)**. This allows our AI agents to securely query and manipulate the CRM database without hardcoding fragile API integrations.
* **Backend Compute:** Use **Modal** to host the heavy Python web-scraping and data-enrichment scripts.

# 6. Your First Output Requirements
Before writing any application code, provide:
1. **System Architecture Diagram (Text/Mermaid):** Map out how the frontend UI, n8n workflows, LangGraph agents, and the database will communicate.
2. **Database Schema:** Define the core models for `Leads`, `Events`, `Organizations`, and `AgentActions`.
3. **Tech Stack Confirmation:** Define exactly which frameworks we are initializing for the frontend UI and the backend API, keeping in mind our requirement for a modular, high-performance stack.

i want to build something better than this https://www.leadstack.dev

# 7. Web Scraping & Knowledge Ingestion Engine
To ensure you have full context of the competitive landscape, modern design patterns, and engineering standards before building, you will ingest external web knowledge using specific open-source scraping tools.

## Recommended Open-Source Scraping Tools:
* **Crawl4AI (github.com/unclecode/crawl4ai):** Use this fast, asynchronous, LLM-friendly web crawler to scrape target domains. Configure it to bypass anti-scraping protections, crawl deep links, and output clean, structured Markdown instead of raw HTML.
* **Reader (github.com/jina-ai/reader):** Use Jina Reader's API or local integration to convert complex web URLs into clean, readable text perfectly formatted for LLM token optimization.
* **Phantombuster / Apify (Open Source CLI SDKs):** Deploy these for targeted scraping of structured platform data (like LinkedIn company profiles or public CRM directories) if deep authentication is required.

## Target Knowledge Sources to Scrape & Analyze:
You must scrape, parse, and embed the knowledge from the following websites to master our architectural objectives:
1. **https://www.leadstack.dev** -> Analyze their stack structure, positioning, core product features, and developer documentation to see how they handle lead tooling.
2. **https://twenty.dev** -> Study their public database schemas, core packages, and workspace layout patterns.
3. **https://docs.n8n.io** -> Understand advanced webhook structure and how an open-source CRM can natively interface with node-based automation platforms.

## Execution Directive:
Using the Markdown files generated by Crawl4AI/Jina Reader from these sites, construct a local vector index or structured `docs/knowledge_base/` folder within this project. Read this knowledge base completely to align your architectural decisions, API endpoints, and schema layouts with elite production standards before generating any boilerplate code.


# 8. Authenticated Deep-Scraping Strategy (Gated Content)
To fully understand the competitive landscape (e.g., leadstack.dev and its internal dashboards), we need to scrape not just the public marketing pages, but all nested URLs, including those hidden behind user authentication.

## Technical Requirements for the Scraper:
You are required to write a Python scraping pipeline that can handle session authentication, deep crawling, and Markdown conversion.

Use **Playwright** combined with **Crawl4AI** or **Scrapy** to handle this. The pipeline must execute the following logic:

### Step 1: Authentication & Session Management
Write a script utilizing Playwright to handle the login state.
* **Option A (Automated UI Login):** Instruct the headless browser to navigate to the target site's `/login` route, locate the `email` and `password` DOM selectors, input credentials securely via environment variables (`.env`), and click submit.
* **Option B (Cookie Injection):** Allow me to pass a `session_token` or `Cookie` string in the headers. The script must inject this cookie into the Playwright browser context so we bypass the login screen entirely.

### Step 2: Recursive Deep Crawling
Once the session is authenticated, do not just scrape the current page.
* Implement a recursive spider function. It should map the internal dashboard by extracting all `<a href="...">` links that share the same base domain.
* Ensure you implement **Polite Scraping Rules**: Add random delays (e.g., `asyncio.sleep(2)`) between page requests to avoid triggering rate limits, WAFs (Web Application Firewalls like Cloudflare), or account bans.

### Step 3: DOM Parsing & Markdown Output
* Wait for dynamic React/Next.js content to fully load before extracting the HTML.
* Strip out unnecessary navigational noise (sidebars, footers) and focus strictly on the `main` content area.
* Convert the extracted HTML of these gated dashboard pages into clean, optimized Markdown.
* Save the output recursively into our `docs/competitor_analysis/` directory, mirroring the URL path structure (e.g., `docs/competitor_analysis/dashboard/settings.md`).

## Your First Action:
Write the complete Python script (e.g., `scraper.py`) that implements the "Cookie Injection" method using Crawl4AI or Playwright. Include a `.env.example` file showing exactly how I should format my login credentials or session cookies.