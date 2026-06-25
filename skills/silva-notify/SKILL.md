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
