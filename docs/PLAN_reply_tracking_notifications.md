# Plan: Reliable reply detection + tracking IDs + notifications

## Problem diagnosis (confirmed by reading the code)

Replies aren't being detected because of three compounding bugs, and notifications are missing for key events:

1. **Replies are gated behind an active email *sequence*.** `processReply` and
   `processReplyBySender` in `src/lib/email-listener.ts` both `return` early when
   the lead has no `active` `emailSequence`. Manually-sent emails and test emails
   never create a sequence, so their replies are dropped on the floor.

2. **Gmail reply matching can never match.** `sendViaGmailApi` returns Gmail's
   *internal* message id (`result.id`) and we store that in the sent Event. But a
   reply's `In-Reply-To` header carries the original **RFC-822 Message-ID**, a
   different value Gmail generated and we never captured. So `reply:<messageId>`
   lookups always miss.

3. **`X-LeadFlowX-Tracking` never comes back on replies.** Custom `X-` headers
   live only on the outbound message; no client echoes them. The only reliable
   anchor a reply carries is `In-Reply-To`/`References` → the original Message-ID.

4. **Notification gaps.** `email_sent` is a throttled type but nothing emits it.
   Manual lead creation (`POST /api/leads`) and send failures produce no
   notification. (Import, webhook, and capture already notify via `ingestLead`.)

## Approach

Anchor every outbound email on a **Message-ID we generate and store**, in a new
`SentEmail` table that is independent of sequences. Match replies by
`In-Reply-To`/`References` → `SentEmail.messageId`, falling back to sender email.
This makes manual sends, sequence sends, and test sends all trackable uniformly.

### 1. Schema — new `SentEmail` model + migration

```prisma
model SentEmail {
  id             String   @id @default(cuid())
  organizationId String
  leadId         String?              // null for test emails
  emailAccountId String?
  trackingId     String   @unique     // trk_...
  messageId      String   @unique     // RFC-822 Message-ID we generate: <trk_...@domain>
  providerId     String?              // Gmail internal id / SMTP messageId (debug)
  subject        String?
  toEmail        String
  isTest         Boolean  @default(false)
  createdAt      DateTime @default(now())

  @@index([organizationId])
  @@index([leadId])
  @@index([messageId])
  @@map("sent_emails")
}
```

Add relation-free (query by id) to avoid touching Lead/Org models heavily; add a
back-relation on Lead only if convenient. Migration via `prisma migrate dev`
(local) then it deploys with the existing `migrate deploy` flow.

### 2. Generate + set a real Message-ID on send (`src/lib/email-sender.ts`)

- Build `const domain = new URL(APP_URL).hostname` (fallback `leadflowx.app`);
  `const rfcMessageId = \`<${trackingId}@${domain}>\`;`
- **SMTP:** pass `messageId: rfcMessageId` in `transporter.sendMail(...)` so
  nodemailer uses our id verbatim.
- **Gmail:** add `Message-ID: ${rfcMessageId}` to the raw MIME headers in
  `sendViaGmailApi` (new optional param). Gmail preserves a supplied Message-ID.
- After a successful send, `prisma.sentEmail.create({...})` with `trackingId`,
  `messageId: rfcMessageId`, `providerId: messageId`, `leadId`, etc.
- Keep the existing Event write (unchanged) for the lead timeline.

### 3. Test email tracking (`src/app/api/email-accounts/send-test/route.ts`)

- Route the test send **through `sendEmail()`** (or mirror its Message-ID +
  SentEmail logic) instead of calling nodemailer/Gmail directly, passing a fresh
  `trackingId`, `isTest: true`, `leadId: null`.
- This gives test emails the same reply-trackable Message-ID as real ones.

### 4. Reply matching rewrite (`src/lib/email-listener.ts` + `gmail-oauth.ts`)

New resolution order in a shared `resolveReplyTarget(parsed)`:
1. Parse `In-Reply-To` / last `References` id → look up `SentEmail.messageId`.
   - If found → we know `leadId` (or it's a test), `organizationId`, tracking.
2. Fallback: match sender address to a `Lead` in any org that has a `SentEmail`
   to that address (handles clients that drop In-Reply-To).
3. **Remove the "active sequence required" gate.** Record the reply regardless;
   sequence cancellation/stage-change stays as an *optional* side-effect when a
   sequence happens to exist.

- **Test reply (leadId null):** per your choice — if the sender matches an
  existing lead, attach the reply to that lead; always emit a
  `reply_received` notification confirming the round-trip works.
- Fix Gmail `parsed.from` to use a properly parsed address (strip `Name <...>`),
  not the raw header, so dedup + lead matching work.
- `EmailReply.sequenceEmailId` becomes truly optional (already nullable in
  schema) — set it only when a sequence email is found.

### 5. Notifications (respect settings, in-app + Telegram)

- **Emails sent** (`email_sent`, throttled 30s already): emit from `sendEmail()`
  after success, when `leadId` present. Skip for test sends.
- **Send failures** (new type `email_failed`, no throttle): emit from
  `sendEmail()` catch block; add icon/color/route in `NotificationPanel.tsx`.
- **New leads (manual add):** add `createNotification({ type: 'new_lead' ... })`
  in `POST /api/leads` after create (import/webhook/capture already covered).
- **Lead replies:** now fire reliably via the fixed listener (already wired).
- All go through `createNotification`, which already fans out to Telegram
  honoring connected chat IDs. Confirm `notifyEmailReply` etc. gating in
  `telegram.ts` applies; wire `email_sent`/`email_failed`/`new_lead` to their
  own opt-out settings keys if present, else default-on.
- Add `email_failed` (and confirm `new_lead`, `email_sent`) to
  `NotificationPanel.tsx` icon/color/link maps so they render.

### 6. Config correctness

- Both cron edge functions and `email-sender.ts` hardcode the ngrok URL
  `chip-chaplain-tapeless.ngrok-free.dev` as fallback. Leave the runtime value to
  `NEXT_PUBLIC_APP_URL` (set in `.env`), but note the Message-ID domain derives
  from it — fine as long as it's stable. No secret changes.

## Verification

- `npx prisma migrate dev` creates + applies the `SentEmail` migration locally;
  confirm `migrate status` clean.
- `tsc --noEmit` + `npm run build` pass.
- Unit-level: send a test email, confirm a `SentEmail` row with a
  `<trk_...@domain>` Message-ID; simulate a reply payload whose `In-Reply-To`
  equals that Message-ID and confirm `checkEmailReplies` records an `EmailReply`
  + fires `reply_received`.
- Manual create a lead → `new_lead` notification appears.

## Out of scope / flagged

- The DB writes (new table) apply to the same Supabase prod DB `.env` points to;
  additive and non-destructive.
- Deliverability of a self-generated Message-ID is standard and accepted by
  Gmail/most servers; if a provider rewrites it, the sender-email fallback (step
  4.2) still catches the reply.
