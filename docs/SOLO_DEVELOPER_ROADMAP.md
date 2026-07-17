# LeadFlowX Solo Developer Roadmap

> **Reality Check:** Solo developer, no funding, free hosting (Vercel), must work for any business
> **Philosophy:** Build light, build smart, use FREE tools, mobile-first UI
> **Goal:** Production-ready platform that non-technical users love

---

## 🎯 Core Principles

1. **FREE First** - Only use free tiers and open-source tools
2. **Mobile-First** - 70% of traffic is mobile, design for thumbs
3. **Simple UI** - Non-technical users should never feel overwhelmed
4. **Modals Over Pages** - Reduce navigation complexity, but keep SEO pages
5. **Test Before Commit** - Every feature must be tested before merging
6. **Lightweight** - Must run on Vercel free tier (no heavy background jobs)

---

## 📊 Competitor Analysis & Our Edge

| Competitor | Weakness | Our Edge |
|------------|----------|----------|
| **HubSpot** | Expensive, complex | Free tier, simple UI, AI-powered |
| **Monday.com** | Not CRM-focused | Purpose-built for lead management |
| **Pipedrive** | No free tier, no AI | Free tier + AI enrichment + scoring |
| **Zoho CRM** | Complex setup | 5-minute setup with templates |
| **Salesforce** | Enterprise-only | SMB-friendly, no learning curve |
| **Make.com/Zapier** | Technical | Visual workflow builder for non-techies |

### Our Unique Selling Points (USPs)
1. **AI-First** - Automatic enrichment, scoring, and outreach drafting
2. **Industry Templates** - "What's your business?" → Pre-configured workflows
3. **Zero-Code Capture** - QR codes, link-in-bio pages, copy-paste forms
4. **Unified Inbox** - All communications in one place
5. **Human-in-the-Loop** - Choose manual or automatic mode
6. **Free Forever Tier** - Generous free tier for small businesses

---

## 🗓️ Phase-by-Phase Implementation Plan

---

## PHASE 1: Foundation & Human Review System (Weeks 1-3)

### 1.1 Database Schema Updates
- [ ] Add `ApprovalRequest` model for human review workflow
- [ ] Add `OrganizationSettings` model for manual/automatic toggle
- [ ] Add `LeadActivity` model for activity tracking
- [ ] Add `AuditLog` model for compliance (lightweight)
- [ ] Add `BusinessType` enum and `BusinessProfile` model

```prisma
model ApprovalRequest {
  id          String   @id @default(cuid())
  actionType  String   // send_email, close_deal, change_stage
  actionData  String   // JSON
  leadId      String?
  lead        Lead?   @relation(fields: [leadId], references: [id])
  requestedBy String
  status      String   @default("pending") // pending, approved, rejected, expired
  reviewedBy  String?
  reviewedAt  DateTime?
  reason      String?  // Rejection reason
  createdAt   DateTime @default(now())
  expiresAt   DateTime?
  organizationId String
  organization Organization @relation(fields: [organizationId], references: [id])
}

model OrganizationSettings {
  id             String   @id @default(cuid())
  organizationId String   @unique
  organization   Organization @relation(fields: [organizationId], references: [id])
  
  // Manual vs Automatic
  autoEnrich    Boolean  @default(true)
  autoScore     Boolean  @default(true)
  autoDraft     Boolean  @default(false) // Default to manual
  autoSend      Boolean  @default(false) // Always require approval for sending
  
  // Approval thresholds
  emailApprovalRequired  Boolean @default(true)
  emailApprovalMinScore  Int     @default(80) // Only auto-send if score >= 80
  
  // Notifications
  notifyOnNewLead      Boolean @default(true)
  notifyOnHighIntent   Boolean @default(true)
  notifyOnEmailSent    Boolean @default(true)
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model BusinessProfile {
  id             String   @id @default(cuid())
  organizationId String   @unique
  organization   Organization @relation(fields: [organizationId], references: [id])
  
  businessType   String   // restaurant, salon, gym, consultant, ecommerce, real_estate, other
  businessName   String?
  industry       String?
  
  // Capture preferences
  captureMethod  String[] @default([]) // qr_code, link_in_bio, form_embed, landing_page
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

### 1.2 Human Review System (Core Feature)
- [ ] Create `/lib/approvals.ts` - Approval workflow logic
- [ ] Create `/app/api/approvals/route.ts` - List, approve, reject endpoints
- [ ] Create `/app/api/approvals/[id]/route.ts` - Single approval operations
- [ ] Create `/components/ApprovalQueue.tsx` - Approval queue component
- [ ] Create `/components/ApprovalCard.tsx` - Individual approval card
- [ ] Add approval count badge to TopNav
- [ ] Create `/app/approvals/page.tsx` - Approval dashboard page

### 1.3 Organization Settings Page
- [ ] Create `/app/settings/automation/page.tsx` - Manual/Automatic toggle UI
- [ ] Create `/app/api/settings/route.ts` - Settings CRUD
- [ ] Add visual toggle switches for each automation type
- [ ] Add threshold sliders (e.g., "Auto-send if score >= X")

### 1.4 Audit Logging (Lightweight)
- [ ] Create `/lib/audit.ts` - Simple audit log helper
- [ ] Log key actions: lead created, email sent, stage changed, deal closed
- [ ] Create `/app/settings/audit-log/page.tsx` - View audit logs

---

## PHASE 2: Mobile-First UI Overhaul (Weeks 4-6)

### 2.1 Mobile Navigation Improvements
- [ ] Refactor `Sidebar.tsx` - Bottom navigation for mobile (already done, verify)
- [ ] Add swipe gestures for pipeline cards (left = previous stage, right = next)
- [ ] Add pull-to-refresh on all list pages
- [ ] Optimize touch targets (minimum 44px)
- [ ] Add haptic feedback for actions (using Web Vibration API)

### 2.2 Modal System Enhancement
- [ ] Create `/components/modals/BaseModal.tsx` - Reusable modal base
- [ ] Create `/components/modals/LeadModal.tsx` - Refactor existing
- [ ] Create `/components/modals/EmailPreviewModal.tsx` - Preview before sending
- [ ] Create `/components/modals/ApprovalModal.tsx` - Quick approve/reject
- [ ] Add slide-up animation for mobile modals
- [ ] Add backdrop blur for modern feel

### 2.3 Mobile-Optimized Components
- [ ] Create `/components/ui/MobileCard.tsx` - Touch-friendly card
- [ ] Create `/components/ui/SwipeableCard.tsx` - Swipe actions
- [ ] Create `/components/ui/MobileSearch.tsx` - Full-screen search
- [ ] Optimize tables for mobile (stacked view)
- [ ] Add infinite scroll to pipeline (virtual scrolling)

### 2.4 SEO Pages (Important for Search)
- [ ] Create `/app/features/page.tsx` - Features landing page
- [ ] Create `/app/pricing/page.tsx` - Pricing page (already exists, verify)
- [ ] Create `/app/industries/page.tsx` - Industry-specific landing pages
- [ ] Create `/app/how-it-works/page.tsx` - Step-by-step guide
- [ ] Create `/app/about/page.tsx` - About the platform
- [ ] Add structured data (JSON-LD) for SEO

---

## PHASE 3: Lead Capture for Non-Technical Users (Weeks 7-10)

### 3.1 Business Type Selection (Onboarding)
- [ ] Create `/components/onboarding/BusinessTypeSelector.tsx`
- [ ] Add business types: Restaurant, Salon, Gym, Consultant, E-commerce, Real Estate, Other
- [ ] Auto-generate appropriate templates based on selection
- [ ] Create `/app/onboarding/business-type/page.tsx`

### 3.2 QR Code Generator (FREE)
- [ ] Install `qrcode` package (free, open-source)
- [ ] Create `/lib/qr-generator.ts` - QR code generation
- [ ] Create `/app/capture/qr-code/page.tsx` - QR code dashboard
- [ ] Create `/components/QRCodeDisplay.tsx` - QR code with download
- [ ] Generate printable PDF poster with QR code
- [ ] Add logo/branding to QR code

### 3.3 Link-in-Bio Landing Pages (FREE)
- [ ] Create `/app/[subdomain]/page.tsx` - Dynamic subdomain routing
- [ ] Create `/app/api/landing-pages/route.ts` - Landing page CRUD
- [ ] Create `/app/landing-pages/builder/page.tsx` - Visual builder
- [ ] Create `/components/landing-page/LandingPageBuilder.tsx`
- [ ] Add templates: Simple Form, Booking Page, Lead Magnet
- [ ] Mobile-first design for all landing pages

### 3.4 Form Builder (FREE)
- [ ] Create `/app/forms/builder/page.tsx` - Drag-and-drop form builder
- [ ] Create `/components/form-builder/FormBuilder.tsx`
- [ ] Create `/components/form-builder/FormFieldPalette.tsx`
- [ ] Create `/components/form-builder/FormPreview.tsx`
- [ ] Add field types: Name, Email, Phone, Dropdown, Date, File Upload
- [ ] Create `/app/forms/[id]/page.tsx` - Public form view
- [ ] Create `/app/api/forms/[id]/submit/route.ts` - Form submission

### 3.5 Copy-Paste Widget (FREE)
- [ ] Create `/app/capture/widget/page.tsx` - Widget generator
- [ ] Generate single-line JavaScript embed code
- [ ] Create `/public/widget.js` - Standalone widget script
- [ ] Add widget styles (popup, slide-in, inline)
- [ ] Add exit-intent detection (free, client-side)

---

## PHASE 4: Visual Workflow Builder (Weeks 11-15)

### 4.1 Workflow Engine Enhancement
- [ ] Refactor `/lib/workflow-engine.ts` - Add more action types
- [ ] Add actions: wait, condition, add_tag, notify, web_request
- [ ] Add triggers: form_submit, stage_change, score_threshold, tag_added
- [ ] Add conditions: if score >= X, if industry = Y, if location = Z

### 4.2 Visual Workflow Builder UI
- [ ] Create `/app/workflows/builder/page.tsx` - Visual builder page
- [ ] Create `/components/workflow/WorkflowCanvas.tsx` - Drag-and-drop canvas
- [ ] Create `/components/workflow/TriggerNode.tsx` - Trigger blocks
- [ ] Create `/components/workflow/ActionNode.tsx` - Action blocks
- [ ] Create `/components/workflow/ConditionNode.tsx` - Condition blocks
- [ ] Create `/components/workflow/NodePalette.tsx` - Drag palette
- [ ] Use React Flow (free, open-source) for node-based UI

### 4.3 Pre-Built Templates (By Business Type)
- [ ] Create `/lib/workflow-templates.ts` - Template definitions
- [ ] **Restaurant Template**: Welcome → Menu PDF → Discount offer → Reservation reminder
- [ ] **Salon Template**: Welcome → Service menu → Booking link → Reminder (1 day before)
- [ ] **Gym Template**: Welcome → Free trial offer → Class schedule → Membership offer
- [ ] **Consultant Template**: Welcome → Case studies → Discovery call booking → Follow-up
- [ ] **E-commerce Template**: Welcome → Product recommendations → Cart abandonment → Review request
- [ ] **Real Estate Template**: Property inquiry → Viewing schedule → Follow-up → Offer

### 4.4 Workflow Testing
- [ ] Create `/app/workflows/[id]/test/page.tsx` - Test workflow
- [ ] Add workflow execution preview
- [ ] Add workflow history view

---

## PHASE 5: Enhanced Lead Management (Weeks 16-18)

### 5.1 Lead Activity Timeline
- [ ] Create `/components/lead/ActivityTimeline.tsx`
- [ ] Track: emails sent, opened, clicked, stage changes, notes, calls
- [ ] Add activity filters
- [ ] Create `/app/api/leads/[id]/activities/route.ts`

### 5.2 Lead Tags System
- [ ] Add `LeadTag` and `LeadTagRelation` models
- [ ] Create `/components/lead/TagManager.tsx`
- [ ] Create `/app/settings/tags/page.tsx` - Tag management
- [ ] Add tag-based filtering
- [ ] Add tag-based workflow triggers

### 5.3 Lead Notes & Tasks
- [ ] Create `/components/lead/NotesSection.tsx`
- [ ] Create `/components/lead/TasksSection.tsx`
- [ ] Add task due dates and reminders
- [ ] Create `/app/tasks/page.tsx` - Task dashboard

### 5.4 Lead Scoring Enhancement
- [ ] Add engagement tracking (email opens, clicks)
- [ ] Add behavior scoring (form interactions, page visits)
- [ ] Create `/components/lead/ScoreBreakdown.tsx` - Score explanation
- [ ] Add score history chart

---

## PHASE 6: Communication Hub (Weeks 19-22)

### 6.1 Unified Inbox
- [ ] Create `/app/inbox/page.tsx` - Unified inbox
- [ ] Create `/components/inbox/InboxList.tsx`
- [ ] Create `/components/inbox/ConversationView.tsx`
- [ ] Create `/components/inbox/ComposeMessage.tsx`
- [ ] Combine emails, notes, and activities

### 6.2 Email Enhancement
- [ ] Add email templates system
- [ ] Create `/app/settings/email-templates/page.tsx`
- [ ] Add email scheduling (send later)
- [ ] Add email tracking pixels (open tracking)
- [ ] Add link click tracking

### 6.3 Telegram Integration (FREE)
- [ ] Enhance existing Telegram integration
- [ ] Add Telegram as communication channel
- [ ] Create `/app/settings/telegram/page.tsx` - Telegram setup guide
- [ ] Add Telegram bot for lead notifications

### 6.4 WhatsApp Click-to-Chat (FREE)
- [ ] Add WhatsApp click-to-chat links (no API needed)
- [ ] Create `/components/lead/WhatsAppButton.tsx`
- [ ] Add WhatsApp link to lead profile
- [ ] Track WhatsApp clicks

---

## PHASE 7: Analytics & Reporting (Weeks 23-25)

### 7.1 Dashboard Enhancement
- [ ] Create `/components/dashboard/ConversionFunnel.tsx`
- [ ] Create `/components/dashboard/SourceBreakdown.tsx`
- [ ] Create `/components/dashboard/TeamPerformance.tsx`
- [ ] Add date range filters
- [ ] Add comparison (this week vs last week)

### 7.2 Custom Reports
- [ ] Create `/app/reports/builder/page.tsx`
- [ ] Create `/components/reports/ReportBuilder.tsx`
- [ ] Add report templates
- [ ] Add export to CSV/Excel

### 7.3 Scheduled Reports (FREE)
- [ ] Create `/app/api/reports/schedule/route.ts`
- [ ] Use Vercel Cron Jobs (free)
- [ ] Email reports weekly/monthly

---

## PHASE 8: Polish & Launch (Weeks 26-28)

### 8.1 Performance Optimization
- [ ] Audit bundle size
- [ ] Implement lazy loading for all modals
- [ ] Optimize images (WebP, lazy load)
- [ ] Add service worker for offline support
- [ ] Implement virtual scrolling for long lists

### 8.2 Error Handling
- [ ] Add error boundaries to all pages
- [ ] Create `/app/error.tsx` - Global error page
- [ ] Add user-friendly error messages
- [ ] Add error recovery suggestions

### 8.3 Onboarding Flow
- [ ] Create `/app/onboarding/welcome/page.tsx`
- [ ] Create `/app/onboarding/business-type/page.tsx`
- [ ] Create `/app/onboarding/import/page.tsx` - Import existing leads
- [ ] Create `/app/onboarding/complete/page.tsx`
- [ ] Add progress indicator

### 8.4 Help & Documentation
- [ ] Create `/app/help/page.tsx` - Help center
- [ ] Add contextual help tooltips
- [ ] Create getting started guide
- [ ] Add video tutorials (embedded YouTube)

### 8.5 Testing
- [ ] Write unit tests for approval workflow
- [ ] Write integration tests for lead capture
- [ ] Write E2E tests for critical paths
- [ ] Test on mobile devices
- [ ] Test on slow 3G connection

---

## 🆓 FREE Integrations Only

### Communication (FREE Tiers)
| Service | Free Tier | Use Case |
|---------|-----------|----------|
| Resend | 3,000 emails/month | Transactional emails |
| Telegram Bot | Unlimited | Notifications |
| WhatsApp | Click-to-chat links | Direct messaging |
| Supabase Auth | 50,000 users | Authentication |

### Infrastructure (FREE Tiers)
| Service | Free Tier | Use Case |
|---------|-----------|----------|
| Vercel | 100GB bandwidth | Hosting |
| Supabase | 500MB database | Database |
| Upstash Redis | 10,000 requests/day | Rate limiting |
| Sentry | 5,000 errors/month | Error tracking |
| Modal | $18 free credits | Web crawling |

### Future Paid Integrations (When Funded)
- Twilio SMS ($0.0075/SMS)
- Stripe (2.9% + $0.30/transaction)
- Clearbit ($99/month for enrichment)
- DocuSign ($10/month for e-signatures)

---

## 📱 Mobile-First Design Guidelines

### Touch Targets
- Minimum 44px × 44px for all interactive elements
- 8px minimum spacing between touch targets

### Typography
- 16px minimum body text
- 14px minimum for secondary text
- Line height 1.5 for readability

### Navigation
- Bottom navigation for mobile (thumb-friendly)
- Side navigation for desktop
- Swipe gestures for common actions

### Forms
- Large input fields (48px height)
- Clear labels above inputs
- Inline validation
- Big submit buttons

### Performance
- First Contentful Paint < 1.5s
- Largest Contentful Paint < 2.5s
- Time to Interactive < 3s

---

## 🧪 Testing Checklist

Before committing ANY feature:

- [ ] Works on mobile (Chrome DevTools)
- [ ] Works on tablet
- [ ] Works on desktop
- [ ] Works on slow 3G
- [ ] No console errors
- [ ] No TypeScript errors
- [ ] Passes ESLint
- [ ] Accessible (keyboard navigation)
- [ ] Dark mode compatible
- [ ] Loading states present
- [ ] Error states handled

---

## 📈 Success Metrics

### Technical
- Page load < 2s
- Error rate < 0.1%
- Uptime > 99.9%

### Business
- User signup to first lead < 5 minutes
- User retention > 40% after 7 days
- NPS score > 50

### User Experience
- Task completion rate > 90%
- Support tickets < 5% of users
- Mobile usage > 60%

---

## 🚀 Launch Checklist

- [ ] All critical features working
- [ ] Mobile-first verified
- [ ] Free tier limits documented
- [ ] Privacy policy updated
- [ ] Terms of service updated
- [ ] Error tracking enabled
- [ ] Analytics enabled
- [ ] Backup strategy in place
- [ ] Support email configured
- [ ] Social media links added

---

## 📅 Timeline Summary

| Phase | Duration | Focus |
|-------|----------|-------|
| 1 | Weeks 1-3 | Human Review System |
| 2 | Weeks 4-6 | Mobile-First UI |
| 3 | Weeks 7-10 | Lead Capture |
| 4 | Weeks 11-15 | Visual Workflow Builder |
| 5 | Weeks 16-18 | Enhanced Lead Management |
| 6 | Weeks 19-22 | Communication Hub |
| 7 | Weeks 23-25 | Analytics & Reporting |
| 8 | Weeks 26-28 | Polish & Launch |

**Total: 28 weeks (~7 months)**

---

*Last updated: July 17, 2026*
*Author: Solo Developer Roadmap*