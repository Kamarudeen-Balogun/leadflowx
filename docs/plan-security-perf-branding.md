# Plan: Security hardening + performance/scaling + branded-email feature

Consolidated from three audits (performance ✓, sanitization ✓, vulnerability — pending) plus
the user's additional asks (platform mark on branded emails, wrong hardcoded domains, theme
respects OS preference, mobile responsiveness). Each workstream ends buildable
(`tsc --noEmit` + `npm run build`). Guiding rule: **pick the safest coherent decision that
closes script/SQL injection without double-escaping or breaking existing data.**

---

## Workstream A — Security & sanitization (highest priority)

### A1. Lead PUT stored-XSS (H1, CONFIRMED)
`src/app/api/leads/[id]/route.ts:57-68` copies raw `body[field]` into the DB update, unlike the
POST handler. Fix: apply the **same per-field sanitizers the POST handler uses** — but see the
escaping-strategy decision (A2) so we don't double-escape.
- Route the allow-listed fields through the field-specific sanitizers: `sanitizeName` (name,
  company), `sanitizeEmail` (email; reject empty), `sanitizePhone`, `sanitizeTitle`,
  `sanitizeLocation`, `sanitizeLinkedIn`, `sanitizeUrl` (companyWebsite), `sanitizeIndustry`,
  `sanitizeCompanySize`, `sanitizeInterests`, `sanitizeSource` (source), enum-clean pipelineStage.
- `bio`/`notes`: use `sanitizePlainText` (NOT `sanitizeTextArea`) — see A2.
- Numeric fields (`intentScore`, `outreachConfidence`) → `sanitizeInteger`.
- Keep the org-scope check; run the duplicate-email check on the sanitized email.

### A2. Escaping strategy — the one coherent decision (M1)
The trap: several `sanitize*` helpers HTML-entity-escape (`&`→`&amp;`). If we escape on write AND
escape at the email sink AND React escapes on display, values double/triple-encode ("Acme & Co"
→ "Acme &amp; Co"). Decision:
- **Store clean, human-readable text** (strip tags/control chars/injection vectors, do NOT
  entity-escape) → use `sanitizePlainText`-class helpers for anything rendered as React text or
  interpolated into HTML that gets escaped at its own sink.
- **Escape at each sink**: React escapes automatically for display. For the **email HTML sink**,
  escape substituted values inside `renderTemplate()` (or at the `wrapEmailHTML` content boundary)
  with `escapeHtml`. This is the durable fix — even a bad stored value can't inject into email.
- Net: lead fields stored as plain text; email rendering escapes them; UI escapes them. No
  double-encoding. This matches the existing `[[sanitize-plaintext-vs-string]]` memory.
- **Data migration:** scan existing rows for previously double-encoded entities (like the forms
  `&#x27;` fix) and repair.

### A3. Workflow SSRF (M2)
`src/lib/workflow-engine.ts` `actionWebRequest` fetches a user-configured URL with no guard.
Fix: enforce `https?:` only via `sanitizeUrl`, and block private/loopback/link-local targets
(RFC1918, 127/8, 169.254/16 incl. cloud metadata 169.254.169.254, `::1`, `.internal`). Resolve
host and reject non-public IPs before fetch. Cap response size + timeout.

### A4. Lower-risk sanitization (L2/L3)
- `api/events/track`: run `label`/`path` through `sanitizePlainText` before persist.
- `api/unsubscribe`: `sanitizeEmail(email)` (also fixes match consistency) + `sanitizePlainText(reason)`.
- `EmailPreviewModal` self-XSS (L1): low priority; escape subject before interpolation. Optional.

### A5. Vulnerability-sweep findings (audit ✓ — several CONFIRMED by direct read)

**CRITICAL — fix first, these are pre-auth full-org compromise:**
- **A5.1 Session minting with no credential proof** — `api/auth/set-session/route.ts:5-34` (CONFIRMED).
  Public route mints a valid `lfx_session` from just `{userId, email}` — no password, no Supabase
  token. Account takeover for anyone who knows a victim's UUID+email. FIX: require the Supabase
  `access_token` in the body, verify with `supabase.auth.getUser(token)` server-side, only mint if it
  resolves to the same `userId`. Trace callers (google/callback) to pass the token through.
- **A5.2 `x-organization-id` header trusted as admin auth** — `api/notifications/route.ts:11-39`
  (GET/POST/PUT/DELETE) and `api/settings/route.ts:25` (CONFIRMED). When session auth fails, routes
  synthesize an `admin` auth object from a client header → any anon caller reads/writes any org's
  notifications and reads settings (SMTP/IMAP creds, webhook secret). FIX: delete the header fallback
  entirely; require `getAuthContext()`. Cookie is already sent by the client.

**HIGH:**
- **A5.3** `api/sequences/process/route.ts:4-7` — unauthenticated global email-send trigger for all
  orgs. FIX: gate with `assertCronAuth` (or move under `/api/cron/`).
- **A5.4** `api/unsubscribe/route.ts:104-128` — public GET with no `email` dumps every org's unsubscribe
  list + lead PII. FIX: require auth+org-scope for the list branch; keep only `?email=` public.
- **A5.5** `api/telegram/route.ts:6-29` — unauthenticated read/write of the chat-id registry
  (notification hijack). FIX: require `getAuthContext()`, scope to org.

**MEDIUM:**
- **A5.6** `api/leads/[id]/sequence/route.ts:182-190` — `sequenceEmail.update` by `emailId` not scoped
  to the sequence → cross-org write. FIX: `updateMany({ where:{ id, sequenceId: sequence.id }})`.
- **A5.7** `api/workflows/webhook/route.ts` — `WEBHOOK_SECRET` fail-open default + dead signature
  check. FIX: fail closed when unset; implement real HMAC or remove the helper.
- **A5.8** `api/leads/[id]/route.ts:77-79` — duplicate-email check not org-scoped → cross-org existence
  oracle + spurious blocks. FIX: add `organizationId` to the query. (Fold into A1.)
- **A5.9** `api/credits/route.ts:125-178` + `api/ads/watch/route.ts:15-86` — self-service credit
  granting on unverified client report → billing bypass. FIX: grant only from server-verified
  ad-network postback. (Flag to user — may be intentional for now.)
- **A5.10** `api/telegram/webhook/route.ts` — no `x-telegram-bot-api-secret-token` check (spoofable;
  mitigated by per-user token). FIX: set + verify webhook secret.

**LOW:**
- **A5.11** `lib/session.ts:1` `API_SECRET || 'dev-secret-change-in-production'` fail-open → forgeable
  cookies if env unset (compounds A5.1). FIX: throw on startup if unset in production.
- **A5.12** `api/email-webhook/route.ts:59-64` — reply "from lead" check only warns; trackingId-gated.
  FIX: reject on mismatch.

**Confirmed SAFE (don't touch):** lead routes org-scoping, capture/forms intentional `*` CORS + hardened,
webhook/[token], all `/api/cron/*` (assertCronAuth), all `/api/admin/*` (requireAdmin), no raw SQL in
app code, no hardcoded live secrets.

---

## Workstream B — Correct hardcoded domains / links

Single source of truth already exists: `src/lib/site.ts` (`SITE_URL`, `absoluteUrl`) resolving to
`https://leadflowx-neon.vercel.app` (or `NEXT_PUBLIC_SITE_URL`). Route everything through it.
- **Email privacy link** `src/lib/email-styles.ts:119` uses `${EMAIL_ASSETS_URL}/privacy` — should be
  `${SITE_URL}/privacy` (assets URL is for images, not links). Fix.
- **email-sender.ts** `APP_URL` fallback is a stale ngrok domain (`chip-chaplain-tapeless.ngrok-free.dev`);
  message-id fallback `leadflowx.app`. Replace with `SITE_URL` / its hostname.
- **email-service.ts / marketing-email.ts** `APP_URL` fallback `http://localhost:3000` → keep for
  local dev but prefer `SITE_URL`.
- **`system@leadflowx.app`** placeholder sender (notifications/settings routes): cosmetic; leave or
  swap to a real contact — low priority, note only.
- OAuth redirect fallbacks (`localhost:3000`) are dev fallbacks overridden by env in prod — leave.

## Workstream C — Branded emails + platform mark (feature)

Goal: paid users fully rebrand outreach emails (logo, accent color, business name) AND can edit the
template; free/trial users get the same but **capped at 5 sends** using a branded template. The
platform mark ("Powered by LeadFlowX") is **always present but understated**, with Unsubscribe +
Privacy links.

### C1. Platform mark — always present (your explicit requirement)
`wrapEmailHTML` already has `platformMark: prominent|subtle` and "never removed" intent. Make the
footer always render, for every plan:
`Powered by LeadFlowX · Unsubscribe · Privacy Policy` — subtle (small, low-contrast) for paid,
normal for free/trial. Never omitted regardless of branding. Privacy link via `SITE_URL` (B).

### C2. Pass branding into the email
`send-email/route.ts` already computes `paid`, `platformMark`, `brandName`. Extend it to pass
`logoUrl` and accent color from `resolveBranding()` (org `brandLogoUrl`/`brandColor`) into
`wrapEmailHTML`, so a paid org's outreach uses their logo + color in the header. Free/trial: keep
LeadFlowX logo/blue.

### C3. Editable template + trial 5-use cap
- Reuse the `EmailTemplate` model (org-scoped) for a user's custom outreach template.
- **Paid:** unlimited use of their custom branded template.
- **Free/trial:** allow the branded template but enforce a **5-send cap**. Use `CreditConsumption`
  (proven per-org counter) with a distinct `actionType` = `BRANDED_TEMPLATE_SEND`, counting rows for
  the org; block the 6th with a clear upgrade message. (No schema change; count existing rows.)
- Gate at the send path, not the UI, so it can't be bypassed.
- Decision needed from user: does the 5-use cap reset (monthly) or lifetime? Default: **lifetime for
  trial**, unlimited once paid. Confirm.

---

## Workstream D — Theme + responsiveness

### D1. Respect OS theme for first-time visitors
`layout.tsx` theme script defaults to light and ignores OS. Change: when no saved `theme`, use
`window.matchMedia('(prefers-color-scheme: dark)')`. Keep explicit user choice (localStorage) as an
override. Update `getThemePreference()` similarly. This is the "respect the theme they set on their
laptop" ask.

### D2. Theme-switch correctness audit (grounded by UI audit)
Most of the ~37 hardcoded-color hits are correct and should be LEFT (accent buttons `text-white` on
`bg-primary`/`bg-error`, `bg-black/60` modal scrims, `bg-white` toggle knobs, email-preview thumbnails,
Recharts SVG props, semantic gray status chips). The REAL offenders — hardcoded dark-only palette that
breaks in light mode — are the two Approval components:
- `src/components/ui/ApprovalModal.tsx` (LIVE, imported by TopNav): inner content `text-gray-*`,
  `bg-white/5 border-white/10`, `bg-black/30` pre block (lines ~153-274). Outer shell already tokenized.
- `src/components/ApprovalQueue.tsx`: same dark-only palette throughout (stat cards, filters, modal
  `bg-gray-900`, lines ~144-322).
- `LifecycleEmailManager.tsx:384` `bg-white` — verify it's the email-preview surface (then leave) vs an
  app panel (then tokenize).
Fix: migrate these to tokens (`bg-surface-*`, `text-text-*`, `border-border-subtle`).

### D3. Mobile responsiveness pass (grounded by UI audit)
Top offenders (fixed grids with no responsive collapse, unusable <640px):
- `leads/[id]/page.tsx:1440` & `:1855` + `NewLeadModal.tsx:1440` — `grid-cols-5` template/style pickers
  → `grid-cols-2 sm:grid-cols-3 md:grid-cols-5`.
- `leads/[id]/page.tsx:1509` — `grid-cols-3` sender inputs → `grid-cols-1 sm:grid-cols-3`.
- Approval rows (`ApprovalModal.tsx:170/218`, `ApprovalQueue.tsx:225/278`) — button cluster doesn't wrap.
- `settings/page.tsx` tab bar (~294) — no `overflow-x-auto` wrapper; add it (safe if >6 tabs).
Confirmed already-good (leave): dashboard, pipeline, analytics dashboard, subscription, automation,
Sidebar/TopNav. Playwright mobile screenshot tests exist — extend.

---

## Workstream E — Performance & scaling (from perf audit)

### E1. DB connection pooling (the "max clients" fix) — HIGH
`DATABASE_URL` uses the 6543 transaction pooler + `pgbouncer=true` but is **missing
`connection_limit=1`**. Add it so each serverless lambda holds one connection. (Env change +
document; verify against pooler.)

### E2. Segment-cron N+1 — HIGH
`send-segment-emails` → `calculateUserMetrics` loads every org's full `leads` table per user
(~4k queries/run, memory blowout). Rewrite to aggregate via `groupBy`/`count` keyed by
organizationId in a handful of queries. Same for `getUsersBySegment` (+ pagination) and the weekly
digest (batch counts).

### E3. Missing indexes — MED
Add `@@index([organizationId, createdAt])` on Lead; `@@index([createdAt])` on Notification &
SentEmail; `@@index([emailVerified, marketingOptOut])` on User. Migration + track in Supabase.

### E4. Cron maxDuration — MED
Cron routes inherit the 10s `api/**` cap. Add a `src/app/api/cron/**` entry (60-300s) in
vercel.json, or rely on the N+1 fix to finish fast. Do both.

### E5. Credit-on-read + notification poll — MED/LOW
`api/leads` GET consumes credits on every read (a read doing a write). Stop consuming credits on
list GETs. Return `unreadCount` from the notifications query instead of a second `count`. Consider
short cache on notifications.

### E6. Rate limiter is per-lambda (LOW/scaling)
`sanitize.ts` in-memory Map doesn't hold across lambdas. Note for later: move to Upstash/Vercel KV.
Not blocking; document.

### E7. Heavy client bundles (LOW)
`LeadImportModal` statically imports `papaparse` + `xlsx` (large). Dynamic-import on file select.
Settings/lead pages are huge client components — note for later split.

---

## Suggested execution order
1. **A5.1 + A5.2** (set-session credential proof, x-organization-id fallback removal) — CRITICAL,
   pre-auth full-org compromise. Fix before anything else. Verify login + notifications still work.
2. **A5.3/A5.4/A5.5** (HIGH auth gaps) + **A5.11** (API_SECRET fail-closed).
3. **B** (domains) + **A1/A2/A5.8** (lead XSS + escaping + duplicate-email org scope) — coherent set.
4. **A3** (SSRF) + **A5.6/A5.7/A5.10** + **A4** (low-risk sanitize).
5. **E1/E3/E4** (pooling, indexes, cron duration) — scaling foundation.
6. **E2** (cron N+1 rewrite) — bigger, isolated.
7. **C** (branded emails + platform mark + trial 5-lifetime cap) — feature.
8. **D** (theme OS default, then full theme-switch + mobile sweep, one surface at a time, tracked).
9. **E5/E7** cleanups. **A5.9** (self-service credits) — confirm intent with user before changing.

Commit per workstream; build + typecheck each.

## Decisions locked (from user)
- **C3: trial cap = 5 lifetime edited-template sends** (not monthly reset). Count via CreditConsumption
  pattern, keyed per-org, lifetime total.
- **D: full theme + mobile sweep**, one surface at a time, with tracked progress (no rush).
- **A5.9**: flag self-service credit granting to user before changing (may be intentional for now).
