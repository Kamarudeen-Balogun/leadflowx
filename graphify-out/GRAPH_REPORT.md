# Graph Report - leadflow  (2026-06-27)

## Corpus Check
- 99 files · ~56,844 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 724 nodes · 948 edges · 50 communities (45 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b6e989df`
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
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 46|Community 46]]

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `callAI()` - 15 edges
3. `enrichLead()` - 15 edges
4. `LeadFlowX` - 14 edges
5. `Web Crawling Tools for LeadFlowX AI Agents` - 13 edges
6. `draftOutreach()` - 12 edges
7. `scoreIntent()` - 11 edges
8. `Button()` - 10 edges
9. `sendEmail()` - 10 edges
10. `Webhook Field Documentation` - 10 edges

## Surprising Connections (you probably didn't know these)
- `debugSmtp()` --calls--> `decrypt()`  [EXTRACTED]
  leadflowx-app/scripts/debug-smtp.ts → leadflowx-app/src/lib/encryption.ts
- `PUT()` --calls--> `executeAgent()`  [EXTRACTED]
  leadflowx-app/src/app/api/agents/config/route.ts → leadflowx-app/src/app/api/agents/run/route.ts
- `POST()` --calls--> `draftOutreach()`  [EXTRACTED]
  leadflowx-app/src/app/api/agents/draft/route.ts → leadflowx-app/src/lib/ai-agent.ts
- `POST()` --calls--> `enrichLead()`  [EXTRACTED]
  leadflowx-app/src/app/api/agents/enrich/route.ts → leadflowx-app/src/lib/ai-agent.ts
- `POST()` --calls--> `scoreIntent()`  [EXTRACTED]
  leadflowx-app/src/app/api/agents/score/route.ts → leadflowx-app/src/lib/ai-agent.ts

## Import Cycles
- None detected.

## Communities (50 total, 5 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (45): AGENT_TYPES, PUT(), POST(), analyzeSentiment(), formatAction(), getNotificationTitle(), getNotificationType(), POST() (+37 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (45): AgentConfig, agentMeta, RunResult, Duplicate, EmailAccount, emptyForm, NewAccountForm, EmailAccount (+37 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (39): Cons, Cons, Cons, Cons, Email Authentication Methods for LeadFlowX, For MVP / Testing, For Production, Gmail App Password Setup (+31 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (36): author, dependencies, imap, mailparser, next, nodemailer, prisma, @prisma/client (+28 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (21): metadata, ToastMessage, useToast(), navItems, Sidebar(), SearchResult, TopNav(), NewLeadModal() (+13 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (31): 1. SMTP Email Connection with Persistent Storage, 2. Unsubscribe System, 3. Modal Crawler Service, Crawler Returns Empty Content, Crawling Flow, Email Sending Flow, How It Works, Modal Deployment Fails (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (30): Accessibility, Application, Badges, Brand Identity, Brand Values, Brand Voice, Buttons, Cards (+22 more)

### Community 7 - "Community 7"
Cohesion: 0.15
Nodes (23): mapToPrismaSource(), POST(), MakeWebhookResult, triggerEnrichment(), triggerLeadCapture(), triggerWebhook(), enqueueLead(), getAutoProcess() (+15 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (18): getDefaultHost(), getDefaultPort(), getEmailCredentials(), POST(), PUT(), startBackgroundTasks(), analyzeReplySentiment(), checkAccountReplies() (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.08
Nodes (24): AI Pipeline, API Endpoints, Architecture, CI/CD, Dashboard & Monitoring, Database Reset, Documentation, Email System (+16 more)

### Community 10 - "Community 10"
Cohesion: 0.08
Nodes (23): Architecture Summary, Complete Data Flow Reference, Email & Unsubscribe Flow, How Unsubscribe Works, LeadFlowX — Complete Make.com Setup Guide, Scenario 1: Lead Capture (Real-time), Scenario 2: Safety Net (Scheduled polling), Sending Sequence Emails (+15 more)

### Community 11 - "Community 11"
Cohesion: 0.15
Nodes (16): testSmtp(), getTransporter(), injectUnsubscribeLink(), sendEmail(), SendEmailOptions, SendResult, verifyConnection(), wrapEmailHTML() (+8 more)

### Community 12 - "Community 12"
Cohesion: 0.09
Nodes (22): Bug Fixes, ✅ Completed Features, Critical (Do First), DevOps, Documentation, Email System, Features (Post-MVP), High Priority (+14 more)

### Community 13 - "Community 13"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (18): 1. Install Modal CLI, 2. Deploy the Crawler Service, 3. Update Environment Variables, 4. Test the Deployment, Benefits, Bot detection, Crawl fails with timeout, Development (+10 more)

### Community 15 - "Community 15"
Cohesion: 0.11
Nodes (17): cURL, Duplicate Detected (200 OK), Duplicate Detection, Endpoint, Error (400 Bad Request), Example Requests, Expected JSON Structure, JavaScript (fetch) (+9 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (14): API Endpoints Reference, Architecture Overview, Complete Lead Journey, Configuration, Environment Variables (.env), How the 2 Scenarios Cover Everything, LeadFlowX — Make.com Automation Workflow Guide, Make.com MCP (+6 more)

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (14): AI Pipeline, Commands, Dashboard & Monitoring, Email System, Environment Variables, Features, Lead Management, LeadFlowX App (+6 more)

### Community 18 - "Community 18"
Cohesion: 0.18
Nodes (5): buildChartData(), InteractiveChart(), Lead, ShimmerCardProps, ShimmerStat()

### Community 19 - "Community 19"
Cohesion: 0.18
Nodes (7): AgentAction, Lead, leads, Notification, notifications, PipelineStage, recentActions

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (9): crawl_batch(), crawl_url(), main(), LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent we, Crawl multiple URLs in parallel      Args:         urls: List of URLs to crawl, Test the crawler locally, FastAPI web endpoint for the crawler service, Crawl a URL and return clean markdown + metadata      Args:         url: The URL (+1 more)

### Community 21 - "Community 21"
Cohesion: 0.46
Nodes (7): buildScenarioBlueprint(), callMakeTool(), main(), SOURCES, SourceScenario, updateScenario1(), updateSourceScenarios()

### Community 22 - "Community 22"
Cohesion: 0.29
Nodes (7): Features, Installation, Integration with LeadFlowX, Limitations, Tool 1: Crawl4AI (Recommended), Usage, What it does

### Community 23 - "Community 23"
Cohesion: 0.29
Nodes (7): Features, Installation (Node.js), Integration with LeadFlowX, Limitations, Tool 2: Playwright with Stealth Plugin, Usage, What it does

### Community 24 - "Community 24"
Cohesion: 0.29
Nodes (6): 1. Target Users, 2. The Problem Being Solved, 3. Proposed AI Solution, 4. IBM Bob Integration Strategy, 5. Expected Impact, IBM AI Builders Challenge: Project Brief

### Community 25 - "Community 25"
Cohesion: 0.48
Nodes (6): apiDelete(), apiFetch(), apiGet(), ApiOptions, apiPost(), apiPut()

### Community 26 - "Community 26"
Cohesion: 0.57
Nodes (6): buildEmail1(), buildEmail2(), buildEmail3(), EmailContext, generateSequenceEmails(), wrapHTML()

### Community 27 - "Community 27"
Cohesion: 0.57
Nodes (6): divider(), leads, sendLocalTest(), testAll(), testAllSources(), testMerge()

### Community 28 - "Community 28"
Cohesion: 0.33
Nodes (5): Architecture for LeadFlowX, Implementation Priority, Legal Considerations, Overview, Web Crawling Tools for LeadFlowX AI Agents

### Community 29 - "Community 29"
Cohesion: 0.33
Nodes (6): Features, Integration with LeadFlowX, Limitations, Tool 3: Jina Reader API, Usage, What it does

### Community 30 - "Community 30"
Cohesion: 0.53
Nodes (4): GET(), PUT(), safeJsonParse(), serializeLead()

### Community 31 - "Community 31"
Cohesion: 0.40
Nodes (5): Features, Installation, Limitations, Tool 4: Scrapy + Playwright, What it does

### Community 32 - "Community 32"
Cohesion: 0.40
Nodes (5): Features, Limitations, Tool 5: Firecrawl, Usage (Cloud API), What it does

### Community 33 - "Community 33"
Cohesion: 0.40
Nodes (5): For Enterprise (Phase 3), For MVP / Testing, For Production (Phase 1), For Production (Phase 2), Recommendation for LeadFlowX

### Community 34 - "Community 34"
Cohesion: 0.40
Nodes (5): LinkedIn Scraping (Special Case), Option 1: LinkedIn API (Official), Option 2: Playwright Stealth + User Session, Option 3: Third-party LinkedIn APIs, Recommendation

### Community 36 - "Community 36"
Cohesion: 0.40
Nodes (3): prisma, seedLeads, seedOrgs

### Community 37 - "Community 37"
Cohesion: 0.60
Nodes (3): GET(), POST(), processUnsubscribe()

### Community 38 - "Community 38"
Cohesion: 0.50
Nodes (4): Features, Limitations, Tool 6: Bright Data / ScraperAPI (Commercial), What they do

### Community 39 - "Community 39"
Cohesion: 0.67
Nodes (3): main(), sendTest(), testLeads

## Knowledge Gaps
- **353 isolated node(s):** `nextConfig`, `name`, `version`, `private`, `dev` (+348 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Web Crawling Tools for LeadFlowX AI Agents` connect `Community 28` to `Community 32`, `Community 33`, `Community 34`, `Community 38`, `Community 22`, `Community 23`, `Community 29`, `Community 31`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **Why does `callAI()` connect `Community 0` to `Community 8`, `Community 11`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **What connects `LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent we`, `Crawl a URL and return clean markdown + metadata      Args:         url: The URL`, `Crawl multiple URLs in parallel      Args:         urls: List of URLs to crawl` to the rest of the system?**
  _358 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05052631578947368 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.050921861281826165 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._