---
name: silva-notify
description: Add swappable notifications (email/SMS/push) behind Core.notifications so the app sends transactional messages without coupling to SendGrid/Twilio, and swapping providers is a one-env-var change. Use when the user says "send emails", "transactional email", "SMS notifications", "set up SendGrid/Twilio/Postmark", "email the user", "send a confirmation", "OTP/verification code", or "notification system". Ships a runnable, tested kit (BaseNotificationAdapter + MockNotificationAdapter with an inspectable outbox so tests assert on what was sent) plus a SendGrid vendor template and initNotifications wiring. Built on the silva-adapter pattern. Pairs with silva-platform and email-design/email-sequence.
---

# silva-notify, swappable notifications behind Core.notifications

Transactional messages go through `Core.notifications`, never a provider SDK in app code.
Mock (with an inspectable outbox) for tests, SendGrid/Twilio/Postmark in production, switched
by `NOTIFY_PROVIDER`.

## What you get

```
notify-kit/                          runnable + tested (4/4)
  src/BaseNotificationAdapter.ts     sendEmail (baseline) + sendSms (optional), recipient guard
  src/MockNotificationAdapter.ts     records every send into .emails / .sms outboxes
  src/types.ts, src/errors.ts        EmailMessage, SmsMessage, NotifyResult, NotifyError
  test/notify.test.ts                outbox capture, invalid recipient, sms, NOT_IMPLEMENTED
templates/
  SendGridAdapter.ts                 BaseNotificationAdapter on SendGrid (raw + dynamic templates)
```

## Why the inspectable outbox matters

Tests assert on notifications without a live provider:

```ts
const notify = new MockNotificationAdapter();
await someFlow(notify);
assert.equal(notify.emails[0].subject, 'Welcome');   // no network, deterministic
```

## How to drive it

1. Copy `notify-kit/src` into `@yourorg/notifications`. Verify: `cd notify-kit && npx tsx --test test/*.test.ts` (4/4).
2. Add `SendGridAdapter` (or Twilio for SMS) from `templates/`, lazy-importing the SDK.
3. Wire `initNotifications`: resolve `NOTIFY_PROVIDER`, wrap with `@yourorg/adapter-kit`, register `Core.notifications`.
4. Domain services call `Core.notifications.sendEmail(...)`. Keep templates per-locale; pass
   the user's locale in `data`.

Pairs with **silva-platform**, **silva-adapter**, and the `email-design` / `email-sequence`
skills for the message content itself.

## Gotchas

1. **Sending to real addresses from a test environment is the classic disaster.** One seeded
   production dump plus a staging deploy equals a thousand confused customers. Default
   `NOTIFY_PROVIDER=mock` everywhere except production, and make the real provider opt-IN, never
   opt-out.
2. **Unauthenticated sending domains land in spam, and you will not notice.** SPF, DKIM and DMARC
   on the sending domain are the difference between delivered and silently binned. "It sent fine"
   means the API returned 202, not that anyone received it.
3. **A 202 is not a delivery.** Bounces, complaints and blocks arrive later on a webhook. Without
   handling them you keep mailing a dead address until the provider throttles your whole domain.
4. **Transactional and marketing must not share a sending domain or a provider reputation.** A
   marketing blast that gets complaints will take your password resets down with it. Subdomain
   them separately.
5. **SMS needs E.164 and costs real money per send.** `07700 900000` is not a phone number to
   Twilio. Normalize on input, and rate-limit anything a user can trigger, because an OTP resend
   button with no cooldown is a bill.
6. **Never interpolate user content into a template without escaping.** A display name containing
   HTML renders in the email. Same rule as the browser.
7. **Retries duplicate messages.** A send that times out may well have sent. Key on an idempotency
   id if the message matters, or accept that some users get two.

## The ladder

1. `MockNotificationAdapter` with the inspectable outbox for tests and local dev.
2. A real provider in production only: SendGrid or Postmark for email, Twilio for SMS.
3. Bounce and complaint webhooks wired back into the user record, so a hard bounce marks the
   address dead instead of retrying forever.
4. A queue in front of sends once volume or retries matter, so a provider outage delays messages
   rather than dropping them.
5. Per-locale templates driven by the user's locale in `data`. PT-BR is Brazilian, never
   European, per `CONVENTIONS.md`.

## Done looks like

- `cd notify-kit && npx tsx --test test/*.test.ts` green (4/4).
- Tests assert on the outbox, with zero network calls.
- The real provider unreachable from any non-production environment, verified by config.
- SPF, DKIM and DMARC confirmed on the sending domain before the first real send.
- Bounce handling wired, or explicitly noted as not yet done.
