# Plan: Notifications page + email parity + Phase 3 (3.1, 3.4)

Four workstreams, in order. Each ends buildable (`tsc --noEmit` + `npm run build`).

---

## 1. "View all notifications" page (filter by category + sort)

**Goal:** A full page listing every notification, filterable by category and sortable, linked from the bottom of the notification panel modal.

- **New route** `src/app/notifications/page.tsx` — full-height page (uses normal app chrome).
  - Fetches from existing `GET /api/notifications` (raise `take` via a `?limit=` / `?all=true` param — see API change below).
  - **Category tabs/filters** derived by grouping the existing notification `type` values into buckets:
    - Replies: `reply_positive`, `reply_negative`, `reply_questions`, `reply_received`
    - Leads: `new_lead`, `intent`, `high_intent`, `duplicate_rejected`, `duplicate_merged`, `lead_scored`, `lead_enriched`
    - Emails: `email_sent`, `email_failed`, `outreach`, `draft_ready`, `unsubscribe`
    - Automation: `workflow`, `reminder`
    - Social: `telegram`, `twitter`, `linkedin`
    - Billing: `credits_low`, `credits_added`, `subscription`, `ad_watched`
    - System: `system`, `error`, plus any unmapped type
    - "All" default.
  - **Sort control:** Newest first (default) / Oldest first. Read/unread filter toggle.
  - Reuse the existing `typeIcons` / `typeColors` / `typeRoutes` maps — extract them into a small shared module `src/lib/notification-meta.ts` so both `NotificationPanel` and the new page import one source of truth (plus the category grouping map).
  - Row actions: click → route (same `handleClick` logic), mark read, delete, "Mark all read". Reuse the same fetch calls the panel uses.
  - Mobile-first: stacked list, 44px touch targets, dark-mode tokens.

- **API change** `src/app/api/notifications/route.ts` (GET): accept `?limit=` (default 50, cap ~200) and optional `?category=`/`?type=` filter is not required server-side — filtering can be client-side over the returned set, but bump the default cap so the page shows a meaningful history. Keep it simple: add `limit` param, cap at 200.

- **Panel link** `src/components/ui/NotificationPanel.tsx`: add a "View all notifications" link in the footer (next to / above "Notification Settings") that routes to `/notifications` and closes the panel.

**Files:** new `src/app/notifications/page.tsx`, new `src/lib/notification-meta.ts`, edit `NotificationPanel.tsx`, edit `api/notifications/route.ts`.

---

## 2. Email test/reply parity + "only our mail" reply filtering

**Goal:** Guarantee the test email + test reply exercise the exact same path production outreach uses, and that reply-checking never ingests unrelated inbox mail.

Current state (already solid from prior work): test sends go through `sendEmail(..., isTest:true)`, get a Message-ID, and record a `SentEmail`. Replies match by `In-Reply-To`/`References` → `SentEmail.messageId`, with a sender-address fallback gated on a prior `SentEmail` to that lead. This is already "only replies to mail we sent" for the **lead** path.

Gaps to close:
- **Tighten the IMAP/Gmail fetch to our own sent mail**, reducing how much unrelated inbox mail we even parse:
  - Gmail (`src/lib/gmail-oauth.ts`): the search is `is:unread in:inbox`. Keep unread/inbox, but this is where unrelated mail enters. Matching already filters correctly downstream (`matchedBy === 'none'` → skipped, no read/modify). Confirm we do **not** mark unrelated messages as read (Gmail path must not modify labels on non-matches; IMAP already opens read-only). Document/verify this explicitly.
  - IMAP (`src/lib/email-listener.ts`): already `openBox('INBOX', true)` (read-only) + `UNSEEN`. Non-matches return `false` and are untouched. Good.
- **Test-reply parity:** the test-reply notification path (no lead) currently only fires when `matchedBy !== 'none'`. But a reply to a test email *will* carry our Message-ID (In-Reply-To), so it matches by `message-id` with `sentEmail.isTest === true` and `lead === null` → hits the `if (!lead)` branch. Verify the `sentEmail.isTest` case reaches that branch (right now the branch keys off `!lead`, which is correct for test sends since `leadId` is null). Add an explicit guard so a message that matched **only** by sender-fallback with no lead can never create a phantom test notification.
- **Confirm production parity:** add a short doc comment + a lightweight integration note in the test-send route response so a successful test → reply round trip proves production will work (same `sendEmail`, same `processIncomingEmail`).
- No schema change needed (`SentEmail` exists).

**Files:** edit `src/lib/email-listener.ts` (guard + comments), verify/annotate `src/lib/gmail-oauth.ts` (ensure non-matches are not marked read), minor comment in `send-test/route.ts`.

---

## 3. Phase 3.1 — Business Type onboarding

**Goal:** After signup/verification, let the user pick a business type; persist a `BusinessProfile`; surface matching workflow templates.

- **Model:** `BusinessProfile` already exists (`businessType`, branding, capture methods). No migration needed. Reuse `TEMPLATE_CATEGORIES` keys from `src/lib/workflow-templates-ai.ts` as the canonical business-type list (gym_fitness, restaurant, real_estate, ecommerce, consulting, saas, healthcare, education, general) — matches the workflow template gallery so selection maps 1:1 to templates.
- **Component** `src/components/onboarding/BusinessTypeSelector.tsx` — card grid of types (icon + name + description from `TEMPLATE_CATEGORIES`), single-select, mobile-first, dark-mode.
- **Page** `src/app/onboarding/business-type/page.tsx` — hosts the selector; on submit POSTs to a new API, then routes to `/auth/welcome` (or `/dashboard`).
- **API** `src/app/api/onboarding/business-type/route.ts` (session-auth via `getAuthContext`): upsert `BusinessProfile` for the org (set `businessType`, `businessName` from org name). Also write a `businessType` app setting for quick reads. GET returns current profile.
- **Wire into flow:** after `handleGoToDashboard`/verification, route new users to `/onboarding/business-type` first if no `BusinessProfile` exists; existing users skip. Simplest: welcome page "Go to Dashboard" becomes "Continue" → onboarding if no profile. Keep it non-blocking (a "Skip" link → dashboard).
- **Template surfacing (lightweight):** do NOT auto-create workflow rows (avoids duplicating the workflow engine + generating emails). Instead pass the selected `businessType` to the Workflows template gallery as a default filter (query param or read `businessType` setting) so matching templates are front-and-center. Note this clearly as the chosen tradeoff.

**Files:** new selector component, new onboarding page, new API route, edit `src/app/auth/welcome/page.tsx` (routing), optional small read in workflows templates page.

---

## 4. Phase 3.4 — Form Builder

**Goal:** Build/publish a custom lead-capture form; public form view; submissions flow into `ingestLead()`.

- **Schema (migration):** add models
  - `LeadForm` { id, organizationId, name, slug (unique), fields (JSON), published (bool), styling (JSON, optional), createdAt, updatedAt, index org+slug }
  - Submissions reuse the existing lead pipeline — no separate submission table needed (each submit becomes a lead via `ingestLead`). Optionally store raw submissions later; skip for now.
- **Builder page** `src/app/forms/builder/page.tsx` (+ `[id]` edit) — add/reorder/remove fields; field types: Name, Email, Phone, Text, Dropdown (options), Date, File Upload. Map each field to a lead attribute (name/email/phone/company/etc.) or custom → into lead notes/customFields. Live preview.
- **Components** `src/components/form-builder/FormBuilder.tsx`, `FormFieldPalette.tsx`, `FormPreview.tsx`.
- **Public view** `src/app/forms/[slug]/page.tsx` — chromeless (add to `CHROMELESS_PATHS`), mobile-first, renders published form, posts to submit endpoint. Shows success state.
- **APIs:**
  - `src/app/api/forms/route.ts` (GET list, POST create — session auth)
  - `src/app/api/forms/[id]/route.ts` (GET/PUT/DELETE — session auth)
  - `src/app/api/forms/[slug]/submit/route.ts` (public POST): validate + sanitize (reuse `src/lib/sanitize.ts`), rate-limit (reuse `checkRateLimit`), map fields → `ingestLead({ source: 'web_form', organizationId, ... })`. File uploads: store filename/skip actual binary for v1 (note this), or accept URL only.
- **Entry point:** add "Form Builder" to Settings → Lead Capture page (link/card) alongside the existing QR/link/embed tools.
- **Notification:** submissions already trigger `new_lead` via `ingestLead` path? Confirm — ingestLead creates lead at `Inbound`; wire a `new_lead` notification there if not already (the manual route notifies; ingest path should too). Check and add if missing.

**Files:** schema + migration, 3 builder components, builder page(s), public form page, 3 API routes, edit `AppChrome.tsx` (CHROMELESS_PATHS), edit lead-capture settings page (entry link), possibly `src/lib/lead-ingest.ts` (notification).

---

## 5. TODO.md reconciliation

Mark as done (verified built): 3.2 (QR), 3.3 shareable link + embed parts already covered by capture tooling, 3.5 (embed widget). Mark 3.1 and 3.4 done once built. Add notes where reality differs from the original checklist (e.g., capture tools live under Settings, no separate `/capture/qr-code` route). Update "Last updated" date.

---

## Verification per workstream
- `npx tsc --noEmit` and `npm run build` after each of 1–4.
- Manual: notifications page filters/sorts; test email → reply round trip; onboarding persists profile; form submit creates a lead + notification.
- Security note: public form submit endpoint is unauthenticated by design (like existing capture endpoints) — will apply the same sanitize + rate-limit guards. Flagging explicitly.

## Order & checkpoints
1 → 2 → 3 → 4 → 5, committing/checkpointing after each. Notifications page + email parity first (directly requested + low risk), then Phase 3 features (3.1 then 3.4 per your choice).
