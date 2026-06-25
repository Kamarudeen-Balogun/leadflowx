# LeadFlowX Project TODO

> **Project:** LeadFlowX - Autonomous AI-Powered B2B CRM  
> **Challenge:** IBM AI Builders Challenge  
> **Status:** Phase 1 (Database) + Phase 2 (Core UI) Complete — Phase 3 (API & AI) In Progress

---

## Phase 1: Foundation & Architecture

### System Architecture
- [ ] Create Mermaid system architecture diagram
  - [ ] Map frontend UI (Next.js)
  - [ ] Map n8n workflows
  - [ ] Map LangGraph agents
  - [ ] Map PostgreSQL database
  - [ ] Document API gateway routing logic

### Database Schema
- [x] Design `Leads` table schema
  - [x] Basic contact info (name, email, phone)
  - [x] Company/organization reference
  - [x] Lead source tracking
  - [x] Intent score field
  - [x] Status pipeline tracking
- [x] Design `Organizations` table schema
  - [x] Company details
  - [x] Tech stack identification
  - [x] Industry classification
- [x] Design `Events` table schema
  - [x] Lead activity tracking
  - [x] AI action logging
  - [x] Timestamps and metadata
- [x] Design `AgentActions` table schema
  - [x] Agent type tracking
  - [x] Action status (pending/complete/failed)
  - [x] Output data storage
  - [x] Execution timestamps

### Tech Stack Setup
- [x] Initialize Next.js 14+ project with TypeScript
  - [x] Configure ESLint/Prettier
  - [x] Set up TypeScript strict mode
- [x] Install and configure Tailwind CSS
  - [x] Import Inter font
  - [x] Import Material Symbols
  - [x] Configure design tokens (colors, spacing, typography)
- [x] Set up database (SQLite for dev, PostgreSQL-ready schema)
  - [x] Create database and tables
  - [x] Set up Prisma ORM (v6)
  - [x] Create initial schema push
- [x] Configure environment variables
  - [x] Database connection string
  - [x] Modal API credentials
  - [x] LLM API keys (Anthropic/Claude)
  - [x] Scraping tool credentials

---

## Phase 2: Core UI Components

### Shared Components
- [x] Create `components/layout/Sidebar.tsx`
  - [x] Logo and branding
  - [x] Navigation menu items
  - [x] User profile section
- [x] Create `components/layout/TopNav.tsx`
  - [x] Global search input
  - [x] Notification bell with badge
  - [x] "New Lead" primary button
  - [x] User avatar dropdown
- [x] Create `components/ui/GlassCard.tsx`
  - [x] Semi-transparent background
  - [x] Backdrop blur effect
  - [x] Border styling
- [x] Create `components/ui/Button.tsx`
  - [x] Primary (blue) variant
  - [x] Secondary (outline) variant
  - [x] AI Action (gradient) variant
- [x] Create `components/ui/StatusBadge.tsx`
  - [x] Intent score display
  - [x] Processing status indicator
  - [x] Active/Inactive toggle

### Dashboard Screen
- [x] Create `app/dashboard/page.tsx`
- [x] Implement KPI Cards
  - [x] Active Leads card with trend
  - [x] AI Enrichment Rate card with pulse indicator
  - [x] High-Intent Prospects card with progress bar
- [x] Implement Pipeline Chart
  - [x] SVG area chart for Pipeline Value
  - [x] SVG line for AI Actions
  - [x] Legend and tooltip
- [x] Implement Recent Actions Table
  - [x] Lead Name column with avatar
  - [x] Company column
  - [x] AI Action type badge
  - [x] Time column
  - [x] Status column

### Kanban Pipeline Screen
- [x] Create `app/pipeline/page.tsx`
- [x] Implement 4-column layout
  - [x] Inbound column
  - [x] AI Qualifying column (with loading animation)
  - [x] High Intent column (with intent badge)
  - [x] Ready for Human column
- [x] Create `components/pipeline/LeadCard.tsx`
  - [x] Basic card layout
  - [x] Intent score badge
  - [x] AI glow indicator for processing
  - [x] Action buttons (Review, Engage)
- [ ] Implement drag-and-drop functionality
  - [ ] Move cards between columns
  - [ ] Update status in database

### Lead Detail View
- [x] Create `app/leads/[id]/page.tsx`
- [x] Implement Header Profile Section
  - [x] Large avatar
  - [x] Name, title, company
  - [x] High Intent badge
  - [x] Lead Score display
  - [x] "Approve AI Draft" button
- [x] Implement Left Column (Standard CRM Data)
  - [x] Contact Info card (email, phone, social)
  - [x] Firmographics card (company size, revenue, tech stack)
- [x] Implement Right Column (AI Intelligence)
  - [x] AI Context Summary card with purple border
  - [x] Suggested Outreach card with email draft
  - [x] Regenerate and Send buttons

### AI Agent Workflows Screen
- [x] Create `app/agents/page.tsx`
- [x] Create `components/agents/AgentCard.tsx`
  - [x] Agent icon and name
  - [x] Status indicator (green dot/gray dot)
  - [x] Toggle switch (on/off)
  - [x] "Edit Logic" button
  - [x] Throughput metrics
- [x] Implement 3 agent cards
  - [x] Web Scraper Agent
  - [x] Intent Scorer Agent
  - [x] Outreach Drafter Agent
- [x] Add system health metrics
  - [x] Uptime indicator
  - [x] Active tasks counter

---

## Phase 3: Backend & AI Integration

### Modal Web Scraping Setup
- [ ] Create Python environment for Modal
- [ ] Set up Crawl4AI integration
  - [ ] Configure async crawling
  - [ ] Set up polite scraping rules (delays)
  - [ ] Configure HTML to Markdown conversion
- [ ] Create scraping functions
  - [ ] Company website scraping
  - [ ] LinkedIn profile scraping (public data only)
  - [ ] Tech stack detection
- [ ] Set up webhook endpoint
  - [ ] Receive new lead events
  - [ ] Trigger enrichment pipeline

### LangGraph Agent Orchestration
- [ ] Set up LangGraph environment
- [ ] Create `LeadEnrichmentAgent`
  - [ ] Scrape company website
  - [ ] Extract key information
  - [ ] Update lead record
- [ ] Create `IntentScoringAgent`
  - [ ] Analyze enriched profile
  - [ ] Calculate intent score (0-100)
  - [ ] Update lead record
- [ ] Create `OutreachDrafterAgent`
  - [ ] Generate personalized email draft
  - [ ] Include context from enrichment
  - [ ] Store draft for human review
- [ ] Implement state machine transitions
  - [ ] Inbound → AI Qualifying
  - [ ] AI Qualifying → High Intent / Low Intent
  - [ ] High Intent → Ready for Human

### Database Integration
- [x] Create API routes for CRUD operations
  - [x] `GET /api/leads` - List all leads
  - [x] `POST /api/leads` - Create new lead
  - [x] `GET /api/leads/[id]` - Get lead details
  - [x] `PUT /api/leads/[id]` - Update lead
- [x] Implement webhook handler
  - [x] Parse incoming webhook payload
  - [x] Create lead record
  - [ ] Trigger enrichment agent

### n8n Workflow Integration
- [ ] Set up self-hosted n8n instance
- [ ] Create webhook trigger workflow
  - [ ] Receive lead data
  - [ ] Format for LeadFlowX API
- [ ] Create enrichment workflow
  - [ ] Connect to scraping tools
  - [ ] Process and store results
- [ ] Create notification workflow
  - [ ] Trigger on high intent leads
  - [ ] Send to Slack/email

---

## Phase 4: Integration & Testing

### Frontend-Backend Integration
- [ ] Connect dashboard to real data
- [ ] Connect pipeline to real data
- [ ] Connect lead detail view to real data
- [ ] Implement real-time updates (WebSockets or polling)

### Testing
- [ ] Unit tests for AI agents
- [ ] Integration tests for API endpoints
- [ ] E2E tests for key user flows
- [ ] Test webhook ingestion
- [ ] Test agent orchestration

### Documentation
- [ ] API documentation
- [ ] Agent workflow documentation
- [ ] Deployment guide
- [ ] User manual

---

## Priority Notes

### High Priority (MVP)
1. Database schema with Leads, Organizations, AgentActions
2. Dashboard with KPI cards and recent actions
3. Kanban pipeline with 4 columns
4. Lead detail view with AI context summary
5. Web scraping agent for lead enrichment
6. Intent scoring agent

### Medium Priority
1. Outreach drafter agent
2. n8n workflow automation
3. Real-time updates
4. Agent workflow management UI

### Low Priority (Post-MVP)
1. Advanced analytics
2. Custom agent creation
3. Multi-tenant support
4. Mobile app