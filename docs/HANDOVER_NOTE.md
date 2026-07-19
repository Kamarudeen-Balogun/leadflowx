# LeadFlowX Handover Note

## Project Overview
LeadFlowX is an AI-powered CRM platform built with Next.js 14+ (App Router), Prisma + Supabase, and Tailwind CSS. It follows a dark-first design system driven by CSS variables and uses Material Symbols icons throughout.

## Recent Work

### Lead capture (public ingestion)
- Public capture page at `src/app/c/[orgId]/page.tsx` (chromeless — see `CHROMELESS_PATHS` in `src/components/layout/AppChrome.tsx`).
- In-app **Lead Capture** tool at `src/app/capture/page.tsx` exposes: a shareable link (`/c/<orgId>`), a printable QR code (PNG + SVG via `/api/capture/qr`), and an embed snippet (`embed.js` with `data-org`).
- All lead entry now flows through a single shared library `src/lib/lead-ingest.ts` (`ingestLead()`): normalize → dedup/merge by source priority → create at `Inbound` → enqueue for AI enrichment. Three routes delegate to it: `api/capture/[orgId]`, `api/webhooks/lead`, `api/webhook/[token]`.

### Email templates & personalization
- New shared helper `src/lib/email-template.ts`: `renderTemplate()` substitutes `{{token}}` placeholders, `buildTemplateVars()` maps a lead + sender profile, `TEMPLATE_VARIABLES` is the user-facing token catalog, and `EXAMPLE_TEMPLATE` is a worked starter.
- Per-lead send path (`src/app/api/leads/[id]/send-email/route.ts`) now substitutes tokens in subject + body before wrapping. `{{unsubscribeUrl}}` is preserved and resolved at send time in `src/lib/email-sender.ts`.
- `wrapEmailHTML()` in `src/lib/email-styles.ts` upgraded: table-based, email-client-safe layout with a mobile media query and a working unsubscribe link in the footer.
- Settings → Templates editor (`src/app/settings/page.tsx`, `EmailTemplatesManager`) shows a variables legend + one-click "Load example". The lead composer (`src/app/leads/[id]/page.tsx`) has a "Use template…" picker that reads saved templates from `/api/email-templates`.

### SEO / marketing
- `src/app/sitemap.ts`, per-page `layout.tsx` metadata for `about`, `terms`, `privacy`, `cookies`, `how-it-works`.
- Note: there is **no** `/industries` page (previous handover referenced one in error). `/terms` exists.

### Docs
- New user-facing doc `lead-capture` (in `src/app/docs/[slug]/page.tsx`, registered in `src/lib/docs-nav.ts`) covering link / QR / embed capture.
- `email-setup` doc extended with a personalization-variables section.

## Important Invariants

### Credit consumption
Ad credits are consumed **only** when the subscription/trial has ended (`checkSubscriptionEnded()`), and only in the authenticated leads routes (`api/leads/route.ts`, `api/leads/import/route.ts`). The ingestion pipeline (capture, webhooks, enrichment) never charges credits. Do not add credit logic to the pipeline without a deliberate decision.

## Design System
- CSS variables for theming (`--color-*`, `--spacing-*`) mapped in `tailwind.config.js`: `bg-deep`, `text-primary`, `surface-container`, `primary`, `ai-purple`, etc.
- Material Symbols icons via `<span className="material-symbols-outlined">icon_name</span>`.
- App chrome: `src/components/layout/` (AppChrome, Sidebar with mobile bottom-nav, TopNav). UI kit in `src/components/ui/`; modals in `src/components/modals/` (BaseModal, EmailPreviewModal, etc.).

## Roadmap (planned, not yet built)
Phased reform plan is the source of truth. Order: (2) design-system + mobile-accessibility foundation, (3) branded capture pages, (4) generalized workflow triggers + durable scheduler, (5) Twitter capture automation. Notable known gaps: workflow auto-trigger functions are defined but never called; Twitter monitor scheduler is never invoked.

## Useful Commands
```bash
npm run dev            # dev server
npm run lint           # eslint
npm run build          # production build
npx tsc --noEmit       # typecheck
npx prisma migrate dev # database migrations
npm run db:push        # push schema to Supabase
```

## Environment Setup
- Copy `.env.example` to `.env.local`
- Configure Supabase, OAuth (Google, Twitter, LinkedIn), and Resend/SMTP credentials

---
*Updated: July 2026*
