# LeadFlowX — Full Platform Roadmap

> Last updated: 2026-07-25
> Track progress here. Each item gets checked off as it ships.

---

## Design Principles (All Features)

- **Mobile-first:** Every new page/modal must work on 320px+ screens. Most traffic is mobile.
- **Modal-over-page:** Use `BaseModal` (slide-up on mobile, centered on desktop) instead of creating new pages where possible. Reduce page count, not feature count.
- **Simple navigation:** Only core pages in sidebar/bottom-nav. Secondary features live inside modals or tabs on existing pages.
- **Understandable by anyone:** No jargon-heavy UI. Clear labels, guided flows, progressive disclosure (show basics first, advanced on expand).
- **Consistent styling:** Use existing design tokens (`bg-bg-deep`, `surface-container`, `GlassCard`). No new UI libraries.
- **Touch-friendly:** Minimum 44px tap targets, swipeable where appropriate, drag handles on mobile modals.

---

## Navigation Restructure

Current sidebar (6 items) → Proposed (7 items, better categorized):

| Icon | Label | Path | What lives here |
|------|-------|------|-----------------|
| dashboard | Dashboard | `/dashboard` | KPIs, funnel, recent activity |
| people | Leads | `/leads` | Lead list + kanban toggle + lead detail modals |
| account_tree | Workflows | `/workflows` | Workflow list + builder (redesigned) |
| mail | Outreach | `/outreach` | Email sequences + templates (modal-based) |
| calendar_month | Schedule | `/scheduling` | Meetings + calendar sync |
| monitoring | Analytics | `/analytics` | Funnel, email perf, source ROI |
| settings | Settings | `/settings` | Profile, team, billing, integrations, capture |

**Removed from nav:** Pipeline (merged into Leads as a kanban tab), AI Agents (merged into Workflows as a tab), Capture (moved into Settings > Integrations).

**Mobile bottom nav (5 max):** Dashboard, Leads, Workflows, Outreach, Settings (Analytics accessible from Dashboard or hamburger).

---

## Phase 1: Wire Existing Systems + Quick Wins (Week 1–2)

### 1A. Wire Workflow Automation
- [ ] Call `triggerWorkflowsForNewLead()` in `src/lib/lead-ingest.ts` after lead creation
- [ ] Call `triggerWorkflowsForNewLead()` in `src/app/api/leads/route.ts` POST
- [ ] Call `triggerWorkflowsForStatusChange()` in `src/app/api/leads/[id]/route.ts` PUT when pipelineStage changes
- [ ] Add `resumeAt DateTime?` + `currentActionIndex Int @default(0)` to WorkflowExecution model
- [ ] Fix `wait` action: save resumeAt and return instead of blocking with setTimeout
- [ ] Create `src/app/api/cron/process-workflows/route.ts` (fires time_based triggers + resumes paused executions)
- [ ] Register cron in vercel.json or pg_cron (every 5 min)

### 1B. AI Lead Relevance Scoring
- [ ] Add `relevanceScore Int @default(0)` to Lead model
- [ ] Create `src/lib/ai-relevance.ts` — LLM scores lead vs BusinessProfile
- [ ] Call in `src/lib/lead-ingest.ts` after creation (fire-and-forget)
- [ ] Show relevance badge in lead list/detail (color-coded: green/yellow/red)

### 1C. Email Open & Click Tracking
- [ ] Create `EmailEvent` model (trackingId, type, url?, occurredAt)
- [ ] Create `src/app/api/track/open/[trackingId]/route.ts` — 1x1 GIF response
- [ ] Create `src/app/api/track/click/[trackingId]/route.ts` — record + 302 redirect
- [ ] Inject tracking pixel + rewrite links before sending emails

### 1D. Reply Detection → Sequence Pause
- [ ] Wire `/api/cron/check-email-replies` to create EmailEvent(type: reply)
- [ ] When reply detected, pause the lead's active sequence
- [ ] Ensure cron is registered

---

## Phase 2: Core Differentiators (Weeks 3–6)

### 2A. Enhanced Onboarding Flow
- [ ] Create `OnboardingProfile` model (accountType, businessType, useCases[], teamSize, completedAt)
- [ ] Build multi-step onboarding: Account Type → Business Type → Use Cases → Team Size
- [ ] Mobile-optimized: full-screen steps with progress bar, large tap targets
- [ ] Middleware redirect to `/onboarding` if profile not completed
- [ ] Answers drive: default workflows, visible features, dashboard widgets

### 2B. Individual vs Organization Pricing
- [ ] Add `accountType` field to Organization ('individual' | 'organization')
- [ ] Individual: $15/mo, 200 leads, 1 email account, no team features
- [ ] Organization: $29/mo or $249/yr, 500+ leads, team features
- [ ] Feature-gate team UI behind accountType check
- [ ] Update subscription page to show correct tier

### 2C. Team Invites & Sub-Accounts
- [ ] Create `TeamInvite` model (email, role, token, expiresAt, status)
- [ ] Create `OrgMembership` model (userId, orgId, role)
- [ ] Build Settings > Team page: member list, invite modal, role dropdowns
- [ ] POST /api/team/invite — create invite + send email
- [ ] POST /api/team/invite/[token]/accept — accept flow
- [ ] Create `src/lib/auth/permissions.ts` — role checks (owner/admin/member)
- [ ] Roles: owner (full), admin (no billing), member (view-only)

### 2D. Improved Email Sequences
- [ ] Create `SequenceStep` model (order, type: email|wait|condition, config)
- [ ] Remove hardcoded 3-email limit — support N emails with per-step intervals
- [ ] Conditional branching: if opened → X, if not → Y
- [ ] Business hours scheduling (respect timezone)
- [ ] A/B testing: variant B per email step
- [ ] Visual step builder (mobile-friendly, vertical flow instead of horizontal)
- [ ] Data migration: convert existing sequences to SequenceStep format

### 2E. Drag-and-Drop Kanban Pipeline
- [ ] Install `@dnd-kit/core` + `@dnd-kit/sortable`
- [ ] Build kanban board as a tab/toggle on the Leads page (not separate page)
- [ ] Mobile: horizontal swipe between columns (one column visible at a time)
- [ ] Desktop: multi-column drag-and-drop
- [ ] Drag triggers `triggerWorkflowsForStatusChange`
- [ ] Custom stages per org via CustomerStatus model

---

## Phase 3: Advanced Features (Weeks 7–14)

### 3A. Two-Way Email Sync & Thread View
- [ ] Create `EmailReply` model (leadId, subject, bodyText, receivedAt, messageId)
- [ ] Store parsed reply bodies from check-email-replies cron
- [ ] Build email thread component in lead detail modal (chronological view)
- [ ] Show sent/opened/replied indicators inline

### 3B. Analytics & Reporting Dashboard
- [ ] Conversion funnel visualization (leads → qualified → meeting → closed)
- [ ] Email performance table (open/click/reply rates per sequence)
- [ ] Meeting metrics (booked, completed, cancelled, no-show)
- [ ] Source ROI chart (which sources → closed deals)
- [ ] Time-to-close metrics
- [ ] Mobile: stacked cards with swipeable chart sections

### 3C. Google Calendar / Outlook Sync
- [ ] Create `CalendarConnection` model (provider, tokens, calendarId, syncEnabled)
- [ ] Create `ExternalEvent` model (externalId, start, end, isBusy)
- [ ] Google Calendar OAuth flow (connect/disconnect in Settings > Integrations)
- [ ] Cron: sync external events every 5 min
- [ ] Block synced busy times on public booking pages
- [ ] Write new LeadFlowX meetings to external calendar automatically

### 3D. Outbound Webhooks & API Keys
- [ ] Create `WebhookEndpoint` model (url, secret, events[], isActive)
- [ ] Create `ApiKey` model (keyHash, keyPrefix, scopes[], expiresAt)
- [ ] Webhook dispatch on: lead.created, lead.status_changed, meeting.booked, sequence.completed
- [ ] HMAC-signed payloads (Zapier/Make compatible)
- [ ] Settings > Integrations > Webhooks management UI
- [ ] Settings > Integrations > API Keys management UI
- [ ] Public API: GET/POST /api/v1/leads (key-authed)

### 3E. Advanced Lead Auto-Capture
- [ ] Website tracking snippet: embeddable <script> captures visits, UTMs, form fills
- [ ] Smart forms: AI generates questions based on business type
- [ ] Snippet generator in Settings > Capture with copy-paste code block

---

## UI/UX Overhaul Notes

### Workflow Builder Redesign
The current builder is a wide horizontal card layout that breaks on mobile. Redesign to:
- **Mobile:** Vertical step list (tap step to expand/edit in a bottom-sheet modal)
- **Desktop:** Vertical flow chart with connecting lines, side panel for step config
- **Trigger selection:** Large icon cards in a 2-col grid (not a dropdown)
- **Actions:** Drag-to-reorder vertical list with clear icons per action type
- **Conditions:** Visual if/else branch shown as indented blocks

### Modal-First Approach
Move these from dedicated pages into modals on their parent page:
- Lead detail → modal on Leads page (already works this way for some views)
- New workflow → `BaseModal` on Workflows page (replace inline fixed-overlay)
- Email sequence editor → `BaseModal` on Outreach page
- Meeting scheduling → `BaseModal` on Schedule page
- Team invite → `BaseModal` on Settings > Team tab

### Mobile Patterns
- **Swipe between sections:** On Leads page, swipe between List view and Kanban view
- **Bottom sheet modals:** All modals slide up on mobile with drag handle
- **Collapsible sections:** Use accordion/expand on dense pages instead of scrolling forever
- **Skeleton loaders:** Show content shape while loading (not spinners)
- **Pull-to-refresh:** Already exists, keep using it

---

## Dependency Order

```
1A Wire Workflows ──► 2D Sequences v2, 2E Kanban, 3D Webhooks
1B Relevance Score ──► 3E Auto-Capture
1C Open/Click Track ──► 2D Sequences (conditions), 3A Thread View, 3B Analytics
1D Reply Detection ──► 2D Sequences (pause on reply)
2A Onboarding ──► 2B Pricing ──► 2C Team Invites
```

Phase 3 items (3A–3E) are independent of each other.

---

## Status Key

- [ ] Not started
- [x] Completed
- [~] In progress
