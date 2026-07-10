# Graph Report - leadflow  (2026-07-10)

## Corpus Check
- 220 files · ~307,283 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1232 nodes · 1913 edges · 115 communities (97 shown, 18 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 46 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `eaa464d1`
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
- [[_COMMUNITY_Community 80|Community 80]]
- [[_COMMUNITY_Community 81|Community 81]]
- [[_COMMUNITY_Community 82|Community 82]]
- [[_COMMUNITY_Community 83|Community 83]]
- [[_COMMUNITY_Community 84|Community 84]]
- [[_COMMUNITY_Community 85|Community 85]]
- [[_COMMUNITY_Community 87|Community 87]]
- [[_COMMUNITY_Community 88|Community 88]]
- [[_COMMUNITY_Community 89|Community 89]]
- [[_COMMUNITY_Community 90|Community 90]]
- [[_COMMUNITY_Community 91|Community 91]]
- [[_COMMUNITY_Community 92|Community 92]]
- [[_COMMUNITY_Community 93|Community 93]]
- [[_COMMUNITY_Community 94|Community 94]]
- [[_COMMUNITY_Community 95|Community 95]]
- [[_COMMUNITY_Community 96|Community 96]]
- [[_COMMUNITY_Community 97|Community 97]]
- [[_COMMUNITY_Community 98|Community 98]]
- [[_COMMUNITY_Community 99|Community 99]]
- [[_COMMUNITY_Community 100|Community 100]]
- [[_COMMUNITY_Community 101|Community 101]]
- [[_COMMUNITY_Community 102|Community 102]]
- [[_COMMUNITY_Community 103|Community 103]]
- [[_COMMUNITY_Community 104|Community 104]]
- [[_COMMUNITY_Community 105|Community 105]]
- [[_COMMUNITY_Community 106|Community 106]]
- [[_COMMUNITY_Community 107|Community 107]]
- [[_COMMUNITY_Community 108|Community 108]]
- [[_COMMUNITY_Community 109|Community 109]]
- [[_COMMUNITY_Community 111|Community 111]]

## God Nodes (most connected - your core abstractions)
1. `getAuthContext()` - 92 edges
2. `decrypt()` - 37 edges
3. `createNotification()` - 23 edges
4. `encrypt()` - 18 edges
5. `callAI()` - 17 edges
6. `Button()` - 16 edges
7. `compilerOptions` - 16 edges
8. `enrichLead()` - 15 edges
9. `Twitter/X API Setup Guide for LeadFlowX` - 15 edges
10. `sendEmail()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `debugSmtp()` --calls--> `decrypt()`  [EXTRACTED]
  scripts/debug-smtp.ts → src/lib/encryption.ts
- `DELETE()` --calls--> `getAuthContext()`  [INFERRED]
  src/app/api/leads/[id]/route.ts → src/lib/auth.ts
- `GET()` --calls--> `getAuthContext()`  [INFERRED]
  src/app/api/agents/config/route.ts → src/lib/auth.ts
- `PUT()` --calls--> `executeAgent()`  [INFERRED]
  src/app/api/agents/config/route.ts → src/app/api/agents/run/route.ts
- `GET()` --calls--> `getAuthContext()`  [EXTRACTED]
  src/app/api/agents/pipeline/route.ts → src/lib/auth.ts

## Import Cycles
- 2-file cycle: `src/lib/email-listener.ts -> src/lib/gmail-oauth.ts -> src/lib/email-listener.ts`

## Communities (115 total, 18 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.16
Nodes (14): startBackgroundTasks(), getTransporter(), injectUnsubscribeLink(), sendEmail(), SendEmailOptions, SendResult, verifyConnection(), wrapEmailHTML() (+6 more)

### Community 1 - "Community 1"
Cohesion: 0.14
Nodes (9): features, plans, createClient(), ForgotPasswordModal(), ForgotPasswordModalProps, AuthModalProps, LoginModal(), AuthModalProps (+1 more)

### Community 2 - "Community 2"
Cohesion: 0.12
Nodes (16): dependencies, bullmq, imap, mailparser, next, nodemailer, pg, @prisma/adapter-pg (+8 more)

### Community 3 - "Community 3"
Cohesion: 0.05
Nodes (39): Cons, Cons, Cons, Cons, Email Authentication Methods for LeadFlowX, For MVP / Testing, For Production, Gmail App Password Setup (+31 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (44): POST(), analyzeSentiment(), formatAction(), getNotificationTitle(), getNotificationType(), POST(), analyzeReplySentiment(), GET() (+36 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (31): 1. SMTP Email Connection with Persistent Storage, 2. Unsubscribe System, 3. Modal Crawler Service, Crawler Returns Empty Content, Crawling Flow, Email Sending Flow, How It Works, Modal Deployment Fails (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (52): GET(), POST(), mapToPrismaSource(), POST(), VALID_SOURCES, analyzeReplySentiment(), checkAccountReplies(), checkEmailReplies() (+44 more)

### Community 7 - "Community 7"
Cohesion: 0.16
Nodes (15): POST(), AGENT_TYPES, PUT(), DELETE(), GET(), getAuthContext(), DELETE(), GET() (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.19
Nodes (13): API_RATE_LIMIT, AUTH_RATE_LIMIT, getRedis(), MemoryEntry, memoryStore, rateLimit(), RateLimitResult, WEBHOOK_RATE_LIMIT (+5 more)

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
Nodes (14): EmailAccount, getInitials(), LeadData, LeadDetailPage(), SequenceData, SequenceEmail, TEMPLATE_STYLES, TEMPLATE_STYLES (+6 more)

### Community 16 - "Community 16"
Cohesion: 0.06
Nodes (60): createSupabaseClient(), GET(), POST(), checkGmailOAuthReplies(), decrypt(), encrypt(), checkGmailReplies(), exchangeCodeForTokens() (+52 more)

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (5): POST(), adapter, globalForPrisma, pool, POST()

### Community 18 - "Community 18"
Cohesion: 0.26
Nodes (9): ToastMessage, useToast(), colors, iconColors, ToastContainer(), ToastContainerProps, ToastContext, ToastContextType (+1 more)

### Community 19 - "Community 19"
Cohesion: 0.05
Nodes (43): 7.1 LinkedIn Integration (FREE - OAuth + Basic API), 7.2 Twitter/X Integration (FREE - OAuth + Basic API) - ✅ PRODUCTION READY, 7.3 Facebook/Instagram Integration (FREE - OAuth + Graph API), 8.1 Gym/Fitness Automation Template, 8.2 Real Estate Automation Template, 8.3 E-commerce Automation Template, 8.4 Consulting/Services Automation Template, ~~Advanced Analytics~~ (+35 more)

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (8): AppChrome(), CHROMELESS_PATHS, navItems, Sidebar(), SidebarProps, OnboardingTour(), steps, TourStep

### Community 21 - "Community 21"
Cohesion: 0.06
Nodes (30): Accessibility, Application, Badges, Brand Identity, Brand Values, Brand Voice, Buttons, Cards (+22 more)

### Community 22 - "Community 22"
Cohesion: 0.18
Nodes (8): AgentConfig, agentMeta, RunResult, QueueControl(), QueueItem, QueueStatus, Toggle(), ToggleProps

### Community 23 - "Community 23"
Cohesion: 0.20
Nodes (9): crawl_batch(), crawl_url(), main(), LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent w, Crawl multiple URLs in parallel      Args:         urls: List of URLs to craw, Test the crawler locally, FastAPI web endpoint for the crawler service, Crawl a URL and return clean markdown + metadata      Args:         url: The (+1 more)

### Community 24 - "Community 24"
Cohesion: 0.20
Nodes (9): background_color, description, display, icons, name, orientation, short_name, start_url (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.28
Nodes (10): createServiceClient(), POST(), DELETE(), generateAISequence(), GET(), getIntervalMs(), POST(), PUT() (+2 more)

### Community 26 - "Community 26"
Cohesion: 0.10
Nodes (20): 1.1 Database Migration to Supabase, 1.2 Authentication System, 1.3 Tenant Isolation (Row-Level Security), 1.4 Per-User Webhook Documentation, 2.1 Stripe Integration, 2.2 Subscription UI, 2.3 Tier-Based Feature Limits, 2.4 Sub-Account System (+12 more)

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (6): columns, Lead, PipelineStage, Duplicate, DuplicatesModal(), DuplicatesModalProps

### Community 28 - "Community 28"
Cohesion: 0.10
Nodes (17): plans, GlassCard(), GlassCardProps, WorkflowBuilder(), ExecutionStatus, LEVEL_COLORS, STATUS_COLORS, WorkflowExecution (+9 more)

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
Cohesion: 0.06
Nodes (40): EmailOptions, sendEmail(), stripHtml(), actionAddTag(), actionCondition(), ActionConfig, actionNotify(), actionSearchTwitter() (+32 more)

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
Cohesion: 0.32
Nodes (4): metadata, viewport, LoadingScreen(), ThemeProvider()

### Community 39 - "Community 39"
Cohesion: 0.33
Nodes (4): DESKTOP_VIEWPORT, MOBILE_VIEWPORT, OUTPUT_DIR, pages

### Community 40 - "Community 40"
Cohesion: 0.17
Nodes (5): defaultSettings, EmailAccount, emptyForm, NewAccountForm, Settings

### Community 41 - "Community 41"
Cohesion: 0.39
Nodes (6): cache, CacheEntry, getCachedSettings(), invalidateSettingsCache(), GET(), PUT()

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
Cohesion: 0.10
Nodes (19): API Endpoints, ⚠️ Common Issues:, For Local Development:, For Production (Vercel):, ⚠️ Important: Use OAuth 2.0 Credentials, NOT Consumer Keys!, OAuth Scopes, Overview, Prerequisites (+11 more)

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
Cohesion: 0.12
Nodes (16): 1. Configure API Keys, 2. Initial Extraction, "All semantic chunks failed", Check Status, Daily Commands, Force Re-extraction, Graphify Command Guide for LeadFlowX, Integration with AI Sessions (+8 more)

### Community 76 - "Community 76"
Cohesion: 0.33
Nodes (5): buildCommand, crons, devCommand, installCommand, outputDirectory

### Community 82 - "Community 82"
Cohesion: 0.20
Nodes (8): SearchResult, TopNav(), NewLeadModal(), Notification, NotificationPanel(), NotificationPanelProps, typeColors, typeIcons

### Community 83 - "Community 83"
Cohesion: 0.12
Nodes (17): devDependencies, autoprefixer, eslint, eslint-config-next, playwright, @playwright/test, postcss, prisma (+9 more)

### Community 84 - "Community 84"
Cohesion: 0.40
Nodes (5): getHelpForPath(), HelpPanel(), HelpPanelProps, PageHelp, pageHelpMap

### Community 87 - "Community 87"
Cohesion: 0.20
Nodes (8): EmailAccount, emptyForm, NewAccountForm, Button(), ButtonProps, ConfirmModal(), ConfirmModalProps, NewLeadModalProps

### Community 88 - "Community 88"
Cohesion: 0.18
Nodes (10): author, description, keywords, license, name, prisma, seed, private (+2 more)

### Community 89 - "Community 89"
Cohesion: 0.18
Nodes (10): ACTION_TYPES, ActionType, TEMPLATE_CATEGORIES, TRIGGER_TYPES, TriggerType, Workflow, WorkflowStep, WorkflowTemplate (+2 more)

### Community 90 - "Community 90"
Cohesion: 0.29
Nodes (9): DELETE(), GET(), getDefaultHost(), getDefaultImapHost(), getDefaultImapPort(), getDefaultPort(), getEmailCredentials(), POST() (+1 more)

### Community 91 - "Community 91"
Cohesion: 0.22
Nodes (6): GET(), AuthContext, requireAuth(), listSources(), GET(), GET()

### Community 92 - "Community 92"
Cohesion: 0.20
Nodes (10): scripts, build, db:reset, db:seed, db:studio, dev, lint, lint:fix (+2 more)

### Community 93 - "Community 93"
Cohesion: 0.29
Nodes (7): { createClient }, crypto, generateWebhookSecret(), prisma, { PrismaClient }, supabase, syncUsers()

### Community 94 - "Community 94"
Cohesion: 0.29
Nodes (6): 1. Target Users, 2. The Problem Being Solved, 3. Proposed AI Solution, 4. IBM Bob Integration Strategy, 5. Expected Impact, IBM AI Builders Challenge: Project Brief

### Community 95 - "Community 95"
Cohesion: 0.38
Nodes (4): createSessionCookie(), SessionPayload, verifySessionCookie(), POST()

### Community 96 - "Community 96"
Cohesion: 0.53
Nodes (5): safeJsonParse(), serializeLead(), DELETE(), GET(), PUT()

### Community 97 - "Community 97"
Cohesion: 0.33
Nodes (5): Reply, ResponseViewer(), ResponseViewerProps, sentimentColors, urgencyColors

### Community 98 - "Community 98"
Cohesion: 0.50
Nodes (4): createWorkflowFromTemplate(), WORKFLOW_TEMPLATES, GET(), POST()

### Community 99 - "Community 99"
Cohesion: 0.40
Nodes (3): adapter, globalForPrisma, pool

### Community 100 - "Community 100"
Cohesion: 0.50
Nodes (3): imports, @supabase/functions-js, @supabase/server

### Community 101 - "Community 101"
Cohesion: 0.67
Nodes (3): GET(), POST(), serializeLead()

### Community 102 - "Community 102"
Cohesion: 0.83
Nodes (3): createSupabaseClient(), DELETE(), GET()

### Community 103 - "Community 103"
Cohesion: 0.50
Nodes (3): imports, @supabase/functions-js, @supabase/server

## Knowledge Gaps
- **509 isolated node(s):** `extends`, `nextConfig`, `name`, `version`, `private` (+504 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `getAuthContext()` connect `Community 7` to `Community 0`, `Community 96`, `Community 98`, `Community 4`, `Community 101`, `Community 6`, `Community 41`, `Community 16`, `Community 17`, `Community 25`, `Community 90`, `Community 91`, `Community 95`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Why does `decrypt()` connect `Community 16` to `Community 0`, `Community 33`, `Community 90`, `Community 6`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Why does `Button()` connect `Community 87` to `Community 97`, `Community 40`, `Community 15`, `Community 22`, `Community 89`, `Community 27`, `Community 28`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `getAuthContext()` (e.g. with `PUT()` and `GET()`) actually correct?**
  _`getAuthContext()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Are the 9 inferred relationships involving `decrypt()` (e.g. with `actionFollowTwitter()` and `actionLikeTwitter()`) actually correct?**
  _`decrypt()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Are the 3 inferred relationships involving `encrypt()` (e.g. with `GET()` and `GET()`) actually correct?**
  _`encrypt()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `extends`, `LeadFlowX Web Crawler Service - Hosted on Modal Runs Crawl4AI for intelligent w`, `Crawl a URL and return clean markdown + metadata      Args:         url: The` to the rest of the system?**
  _514 weakly-connected nodes found - possible documentation gaps or missing edges._