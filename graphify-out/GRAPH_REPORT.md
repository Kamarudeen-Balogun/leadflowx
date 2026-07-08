# Graph Report - leadflowx-app  (2026-07-02)

## Corpus Check
- 168 files · ~114,722 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 865 nodes · 1348 edges · 87 communities (77 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0123c844`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 16|Community 16]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]
- [[_COMMUNITY_Community 47|Community 47]]
- [[_COMMUNITY_Community 48|Community 48]]
- [[_COMMUNITY_Community 49|Community 49]]
- [[_COMMUNITY_Community 50|Community 50]]
- [[_COMMUNITY_Community 51|Community 51]]
- [[_COMMUNITY_Community 52|Community 52]]
- [[_COMMUNITY_Community 53|Community 53]]
- [[_COMMUNITY_Community 54|Community 54]]
- [[_COMMUNITY_Community 55|Community 55]]
- [[_COMMUNITY_Community 56|Community 56]]
- [[_COMMUNITY_Community 57|Community 57]]
- [[_COMMUNITY_Community 61|Community 61]]
- [[_COMMUNITY_Community 64|Community 64]]
- [[_COMMUNITY_Community 68|Community 68]]
- [[_COMMUNITY_Community 76|Community 76]]
- [[_COMMUNITY_Community 82|Community 82]]
- [[_COMMUNITY_Community 83|Community 83]]
- [[_COMMUNITY_Community 84|Community 84]]
- [[_COMMUNITY_Community 85|Community 85]]

## God Nodes (most connected - your core abstractions)
1. `getAuthContext()` - 63 edges
2. `createNotification()` - 21 edges
3. `compilerOptions` - 16 edges
4. `callAI()` - 15 edges
5. `enrichLead()` - 15 edges
6. `Button()` - 13 edges
7. `sendEmail()` - 13 edges
8. `decrypt()` - 13 edges
9. `createClient()` - 13 edges
10. `Web Crawling Tools for LeadFlowX AI Agents` - 13 edges

## Surprising Connections (you probably didn't know these)
- `debugSmtp()` --calls--> `decrypt()`  [EXTRACTED]
  scripts/debug-smtp.ts → src/lib/encryption.ts
- `GET()` --calls--> `getAuthContext()`  [INFERRED]
  src/app/api/agents/config/route.ts → src/lib/auth.ts
- `PUT()` --calls--> `getAuthContext()`  [INFERRED]
  src/app/api/agents/config/route.ts → src/lib/auth.ts
- `GET()` --calls--> `getAuthContext()`  [EXTRACTED]
  src/app/api/agents/pipeline/route.ts → src/lib/auth.ts
- `GET()` --calls--> `getAuthContext()`  [EXTRACTED]
  src/app/api/email-accounts/route.ts → src/lib/auth.ts

## Import Cycles
- 2-file cycle: `src/lib/email-listener.ts -> src/lib/gmail-oauth.ts -> src/lib/email-listener.ts`

## Communities (87 total, 10 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (39): GET(), GET(), DELETE(), GET(), getDefaultHost(), getDefaultImapHost(), getDefaultImapPort(), getDefaultPort() (+31 more)

### Community 1 - "Community 1"
Cohesion: 0.19
Nodes (5): createClient(), ForgotPasswordModal(), ForgotPasswordModalProps, AuthModalProps, LoginModal()

### Community 2 - "Community 2"
Cohesion: 0.04
Nodes (44): author, dependencies, bullmq, imap, mailparser, next, nodemailer, prisma (+36 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (39): Cons, Cons, Cons, Cons, Email Authentication Methods for LeadFlowX, For MVP / Testing, For Production, Gmail App Password Setup (+31 more)

### Community 4 - "Community 4"
Cohesion: 0.19
Nodes (17): POST(), POST(), buildLeadProfile(), callAI(), ChatMessage, draftOutreach(), enrichLead(), guessCompanyDomain() (+9 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (31): 1. SMTP Email Connection with Persistent Storage, 2. Unsubscribe System, 3. Modal Crawler Service, Crawler Returns Empty Content, Crawling Flow, Email Sending Flow, How It Works, Modal Deployment Fails (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.14
Nodes (27): mapToPrismaSource(), POST(), MakeWebhookResult, triggerEnrichment(), triggerLeadCapture(), triggerWebhook(), enqueueLead(), getAutoProcess() (+19 more)

### Community 7 - "Community 7"
Cohesion: 0.17
Nodes (16): POST(), POST(), DELETE(), GET(), GET(), POST(), serializeLead(), AuthContext (+8 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (16): API_RATE_LIMIT, AUTH_RATE_LIMIT, getRedis(), MemoryEntry, memoryStore, rateLimit(), RateLimitResult, WEBHOOK_RATE_LIMIT (+8 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (18): 1. Install Modal CLI, 2. Deploy the Crawler Service, 3. Update Environment Variables, 4. Test the Deployment, Benefits, Bot detection, Crawl fails with timeout, Development (+10 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (17): cURL, Duplicate Detected (200 OK), Duplicate Detection, Endpoint, Error (400 Bad Request), Example Requests, Expected JSON Structure, JavaScript (fetch) (+9 more)

### Community 12 - "Community 12"
Cohesion: 0.15
Nodes (7): buildChartData(), InteractiveChart(), Lead, ShimmerCardProps, ShimmerStat(), StatusBadge(), StatusBadgeProps

### Community 13 - "Community 13"
Cohesion: 0.13
Nodes (14): API Endpoints Reference, Architecture Overview, Complete Lead Journey, Configuration, Environment Variables (.env), How the 2 Scenarios Cover Everything, LeadFlowX — Make.com Automation Workflow Guide, Make.com MCP (+6 more)

### Community 14 - "Community 14"
Cohesion: 0.13
Nodes (14): AI Pipeline, Commands, Dashboard & Monitoring, Email System, Environment Variables, Features, Lead Management, LeadFlowX App (+6 more)

### Community 15 - "Community 15"
Cohesion: 0.16
Nodes (12): EmailAccount, getInitials(), LeadData, LeadDetailPage(), SequenceData, SequenceEmail, TEMPLATE_STYLES, Reply (+4 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (29): GET(), analyzeReplySentiment(), GET(), POST(), stripHtml(), analyzeReplySentiment(), checkAccountReplies(), checkEmailReplies() (+21 more)

### Community 17 - "Community 17"
Cohesion: 0.19
Nodes (6): DELETE(), GET(), PUT(), safeJsonParse(), serializeLead(), globalForPrisma

### Community 18 - "Community 18"
Cohesion: 0.26
Nodes (9): ToastMessage, useToast(), colors, iconColors, ToastContainer(), ToastContainerProps, ToastContext, ToastContextType (+1 more)

### Community 19 - "Community 19"
Cohesion: 0.27
Nodes (10): AGENT_TYPES, PUT(), executeAgent(), POST(), runIntentScorer(), runOutreachDrafter(), runWebScraper(), triggerAgentsForLead() (+2 more)

### Community 20 - "Community 20"
Cohesion: 0.16
Nodes (11): CHROMELESS_PATHS, navItems, Sidebar(), SidebarProps, SearchResult, TopNav(), NewLeadModal(), NewLeadModalProps (+3 more)

### Community 21 - "Community 21"
Cohesion: 0.18
Nodes (7): AgentAction, Lead, leads, Notification, notifications, PipelineStage, recentActions

### Community 22 - "Community 22"
Cohesion: 0.18
Nodes (8): AgentConfig, agentMeta, RunResult, QueueControl(), QueueItem, QueueStatus, Toggle(), ToggleProps

### Community 23 - "Community 23"
Cohesion: 0.20
Nodes (9): crawl_batch(), crawl_url(), main(), LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent we, Crawl multiple URLs in parallel      Args:         urls: List of URLs to crawl, Test the crawler locally, FastAPI web endpoint for the crawler service, Crawl a URL and return clean markdown + metadata      Args:         url: The URL (+1 more)

### Community 24 - "Community 24"
Cohesion: 0.20
Nodes (9): background_color, description, display, icons, name, orientation, short_name, start_url (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.32
Nodes (9): createServiceClient(), POST(), DELETE(), generateAISequence(), GET(), getIntervalMs(), POST(), PUT() (+1 more)

### Community 26 - "Community 26"
Cohesion: 0.44
Nodes (8): createWorkers(), enqueueEmailSend(), enqueueLeadProcessing(), getConnection(), getEmailQueue(), getEnrichmentQueue(), getLeadQueue(), getQueueStats()

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (10): columns, Lead, PipelineStage, Button(), ButtonProps, ConfirmModal(), ConfirmModalProps, Duplicate (+2 more)

### Community 28 - "Community 28"
Cohesion: 0.16
Nodes (9): EmailAccount, emptyForm, NewAccountForm, TEMPLATE_STYLES, plans, EmailPreviewModal(), EmailPreviewModalProps, GlassCard() (+1 more)

### Community 29 - "Community 29"
Cohesion: 0.46
Nodes (7): buildScenarioBlueprint(), callMakeTool(), main(), SOURCES, SourceScenario, updateScenario1(), updateSourceScenarios()

### Community 30 - "Community 30"
Cohesion: 0.29
Nodes (7): Features, Installation, Integration with LeadFlowX, Limitations, Tool 1: Crawl4AI (Recommended), Usage, What it does

### Community 31 - "Community 31"
Cohesion: 0.29
Nodes (7): Features, Installation (Node.js), Integration with LeadFlowX, Limitations, Tool 2: Playwright with Stealth Plugin, Usage, What it does

### Community 32 - "Community 32"
Cohesion: 0.48
Nodes (6): apiDelete(), apiFetch(), apiGet(), ApiOptions, apiPost(), apiPut()

### Community 33 - "Community 33"
Cohesion: 0.33
Nodes (3): EmailOptions, sendEmail(), stripHtml()

### Community 34 - "Community 34"
Cohesion: 0.57
Nodes (6): buildEmail1(), buildEmail2(), buildEmail3(), EmailContext, generateSequenceEmails(), wrapHTML()

### Community 35 - "Community 35"
Cohesion: 0.57
Nodes (6): divider(), leads, sendLocalTest(), testAll(), testAllSources(), testMerge()

### Community 36 - "Community 36"
Cohesion: 0.33
Nodes (5): Architecture for LeadFlowX, Implementation Priority, Legal Considerations, Overview, Web Crawling Tools for LeadFlowX AI Agents

### Community 37 - "Community 37"
Cohesion: 0.33
Nodes (6): Features, Integration with LeadFlowX, Limitations, Tool 3: Jina Reader API, Usage, What it does

### Community 38 - "Community 38"
Cohesion: 0.28
Nodes (5): metadata, viewport, AppChrome(), LoadingScreen(), ThemeProvider()

### Community 39 - "Community 39"
Cohesion: 0.33
Nodes (4): DESKTOP_VIEWPORT, MOBILE_VIEWPORT, OUTPUT_DIR, pages

### Community 40 - "Community 40"
Cohesion: 0.24
Nodes (6): defaultSettings, Settings, ReachOutModal(), ReachOutModalProps, Toast(), ToastProps

### Community 41 - "Community 41"
Cohesion: 0.33
Nodes (7): processOne(), cache, CacheEntry, getCachedSettings(), invalidateSettingsCache(), GET(), PUT()

### Community 42 - "Community 42"
Cohesion: 0.40
Nodes (5): Features, Installation, Limitations, Tool 4: Scrapy + Playwright, What it does

### Community 43 - "Community 43"
Cohesion: 0.40
Nodes (5): Features, Limitations, Tool 5: Firecrawl, Usage (Cloud API), What it does

### Community 44 - "Community 44"
Cohesion: 0.40
Nodes (5): For Enterprise (Phase 3), For MVP / Testing, For Production (Phase 1), For Production (Phase 2), Recommendation for LeadFlowX

### Community 45 - "Community 45"
Cohesion: 0.40
Nodes (5): LinkedIn Scraping (Special Case), Option 1: LinkedIn API (Official), Option 2: Playwright Stealth + User Session, Option 3: Third-party LinkedIn APIs, Recommendation

### Community 46 - "Community 46"
Cohesion: 0.36
Nodes (6): checkModalHealth(), CrawlOptions, CrawlResult, crawlWebsite(), fallbackCompanyResearch(), smartCrawl()

### Community 47 - "Community 47"
Cohesion: 0.40
Nodes (3): prisma, seedLeads, seedOrgs

### Community 48 - "Community 48"
Cohesion: 0.50
Nodes (4): Features, Limitations, Tool 6: Bright Data / ScraperAPI (Commercial), What they do

### Community 49 - "Community 49"
Cohesion: 0.67
Nodes (3): KNOWN_IMAP, POST(), tryConnect()

### Community 50 - "Community 50"
Cohesion: 0.67
Nodes (3): main(), sendTest(), testLeads

### Community 61 - "Community 61"
Cohesion: 0.08
Nodes (8): NotFound(), docsNav, DocsNavItem, getAllSlugs(), getNavForSlug(), DocsPage(), generateStaticParams(), pages

### Community 64 - "Community 64"
Cohesion: 0.33
Nodes (4): features, plans, AuthModalProps, SignupModal()

### Community 82 - "Community 82"
Cohesion: 0.29
Nodes (5): Notification, NotificationPanel(), NotificationPanelProps, typeColors, typeIcons

### Community 83 - "Community 83"
Cohesion: 0.60
Nodes (5): analyzeSentiment(), formatAction(), getNotificationTitle(), getNotificationType(), POST()

### Community 84 - "Community 84"
Cohesion: 0.40
Nodes (5): getHelpForPath(), HelpPanel(), HelpPanelProps, PageHelp, pageHelpMap

## Knowledge Gaps
- **332 isolated node(s):** `nextConfig`, `name`, `version`, `private`, `dev` (+327 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `getAuthContext()` connect `Community 7` to `Community 0`, `Community 4`, `Community 6`, `Community 41`, `Community 17`, `Community 83`, `Community 19`, `Community 25`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Why does `wrapEmailHTML()` connect `Community 0` to `Community 28`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Why does `Button()` connect `Community 27` to `Community 40`, `Community 15`, `Community 20`, `Community 22`, `Community 28`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `getAuthContext()` (e.g. with `PUT()` and `GET()`) actually correct?**
  _`getAuthContext()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent we`, `Crawl a URL and return clean markdown + metadata      Args:         url: The URL`, `Crawl multiple URLs in parallel      Args:         urls: List of URLs to crawl` to the rest of the system?**
  _337 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07617051013277429 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.044444444444444446 - nodes in this community are weakly interconnected._