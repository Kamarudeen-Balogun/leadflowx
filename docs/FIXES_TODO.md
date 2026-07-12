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

- [ ] Fix dynamic tips not showing on mobile
- [ ] Fix notification button not responsive on mobile
- [x] Fix OnboardingTour useInsertionEffect error
- [ ] Improve agent toggle UI with visual feedback (initialization states)
- [ ] Style disconnect button on Twitter card (make it an icon button)

## Integration Issues

- [ ] Fix notification system not working (no in-app notifications)
- [ ] Fix Telegram connection not working (bot doesn't respond to /start)
- [ ] Fix Twitter disconnect not working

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