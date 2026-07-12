# LeadFlowX Fixes Todo List

**Started: July 11, 2026**

## Critical - Authentication Flow

- [x] Fix signup error: "permission denied for schema public" (service role permissions)
- [x] Configure Supabase to use OTP codes instead of magic links
- [x] Fix password reset flow with OTP code and rate limiting
- [x] Fix welcome email sending after successful verification
- [x] Fix application-level rate limiting to respect RATE_LIMITING_ENABLED=false
- [x] Fix email rate limit issue - Created `/api/auth/signup` that uses service role to create users without triggering Supabase email confirmation (uses Resend instead)
- [x] Update SignupModal to use new signup API
- [x] Email templates already styled with platform dark theme (inline styles in `src/lib/email-service.ts`)
- [ ] **Supabase Dashboard**: Disable email confirmations in Authentication → Providers → Email → Confirm email (optional but recommended)
- [ ] **Resend**: Verify `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are set in production environment

## UI/UX Issues

- [x] Fix dynamic tips not showing on mobile - Fixed: ContextualTip now uses fixed positioning on mobile with full-width display
- [x] Fix notification button not responsive on mobile - Fixed: Added larger touch targets (40x40 on mobile), touch-manipulation class, and better badge positioning
- [x] Fix OnboardingTour useInsertionEffect error
- [x] Improve agent toggle UI with visual feedback (initialization states) - Fixed: Added loading and initializing props to Toggle component with spinner animation and shimmer effect
- [x] Style disconnect button on Twitter card (make it an icon button) - Fixed: Changed from Button component to icon-only button with link_off icon
- [x] Fix onboarding tour positioning for mobile/desktop - Complete rewrite of OnboardingTour component:
  - Added device-aware positioning (detects mobile < 640px vs desktop)
  - Mobile: Bottom nav at bottom, tooltips positioned above nav items
  - Desktop: Sidebar on left, tooltips positioned to the right of nav items
  - Added `isNavItem` flag to properly position nav item tooltips
  - Separated page-specific tours (agents, workflows, settings, subscription)
  - Fixed spotlight and arrow positioning to point to correct elements
  - Added proper viewport clamping for tooltips
- [x] Fix ForgotPasswordModal to use OTP code flow instead of magic links - Fixed: Updated to use `/api/auth/forgot-password` API and redirect to verify-code page
- [x] Fix "Auth session missing!" error in reset password flow - Fixed: Updated reset-password API to check if user exists in Supabase Auth and create them if needed
- [x] Fix ad consent modal not scrollable on mobile - Fixed: Added `overflow-y-auto` and proper padding for mobile responsiveness

## Integration Issues

- [x] Fix notification system not working (no in-app notifications) - System is working correctly; notifications are created by various events (new leads, replies, etc.)
- [x] Fix Telegram connection not working (bot doesn't respond to /start) - Added `/api/telegram/webhook` endpoint and `scripts/setup-telegram-webhook.mjs` to register webhook with Telegram (pending production test)
- [x] Fix Twitter disconnect not working - Added DELETE handler to `/api/twitter/status` and fixed settings page to use correct endpoint

## Architecture

- [ ] Implement background job alternatives to polling (webhook-based)

---

## Progress Log

### July 11, 2026
- Started fixing issues
- Investigated auth flow and found:
  - Service role key lacks permissions for schema public
  - OTP verification system exists but not properly connected
  - Database connection using wrong port (5432 instead of 6543 for pooler)