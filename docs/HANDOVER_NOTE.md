# LeadFlowX Handover Note

## Project Overview
LeadFlowX is an AI-powered CRM platform built with Next.js 14+, Supabase, and Tailwind CSS. The project uses the App Router architecture and follows a dark-first design system with Material Symbols icons.

## Completed Work

### Marketing Pages (Standalone Layout)
- [x] **How-it-works page** (`src/app/how-it-works/page.tsx`) - Converted to standalone layout with own navigation
- [x] **Industries page** (`src/app/industries/page.tsx`) - Converted to standalone layout with own navigation
- [x] **About page** (`src/app/about/page.tsx`) - Converted to standalone layout with own navigation
- [x] **Footer links** - Fixed and committed (privacy, terms, cookies pages)

### Key Technical Details
- All marketing pages use `"use client"` directive for client-side interactivity
- Theme toggling implemented with localStorage persistence
- Pages have their own navigation (not using AppChrome layout wrapper)
- ESLint entity escaping fixed using `'` for apostrophes in JSX

## Project Structure Notes

### Design System
- Uses CSS variables for theming: `bg-bg-deep`, `text-text-primary`, `bg-surface-container`, etc.
- Material Symbols icons via `<span className="material-symbols-outlined">icon_name</span>`
- Tailwind CSS with custom configuration in `tailwind.config.js`

### Authentication
- Google OAuth: `src/app/api/auth/google/signin/route.ts` and `callback/route.ts`
- Twitter OAuth: `src/app/api/auth/twitter/callback/route.ts`
- LinkedIn OAuth: `src/app/api/auth/linkedin/callback/route.ts`
- Login/Signup pages in `src/app/auth/`

### API Routes
- Leads: `src/app/api/leads/` (CRUD, import, close)
- Agents: `src/app/api/agents/run/route.ts`
- Approvals: `src/app/api/approvals/`
- Settings: `src/app/api/settings/`
- Notifications: `src/app/api/notifications/route.ts`

### Key Components
- `src/components/layout/` - AppChrome, Sidebar, TopNav
- `src/components/ui/` - GlassCard, AdvancedChart, modals, mobile components
- `src/components/modals/` - BaseModal, ApprovalModal, EmailPreviewModal

## Next Steps / Pending Tasks

### 1. Verify ESLint Fixes
Run `npm run lint` to confirm all ESLint errors in marketing pages are resolved.

### 2. Test Marketing Pages
- Visit `/how-it-works`, `/industries`, `/about` to verify standalone layouts work correctly
- Test theme toggle functionality
- Verify navigation links work

### 3. Potential Future Work
- Add `/terms` page (currently linked in footer but may not exist)
- Review and update SEO metadata for marketing pages
- Consider adding structured data (Schema.org) for SEO

## Useful Commands
```bash
# Run development server
npm run dev

# Run linting
npm run lint

# Build for production
npm run build

# Run database migrations
npx prisma migrate dev

# Push schema to Supabase
npm run db:push
```

## Environment Setup
- Copy `.env.example` to `.env.local`
- Configure Supabase credentials
- Configure OAuth provider credentials (Google, Twitter, LinkedIn)
- Set up Resend for email (optional)

## Latest Commit
`b3b9129c6d36232c884e062a617b830ca4d68444` - Footer links fixed and committed

---
*Generated: July 17, 2026*