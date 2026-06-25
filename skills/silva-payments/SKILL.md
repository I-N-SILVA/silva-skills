---
name: silva-payments
description: Add swappable payment processing (Stripe by default) behind Core.payments, with idempotency and webhook verification done right, so swapping processors is a one-env-var change and retries never double-charge. Use when the user says "add payments", "integrate Stripe", "take payments", "checkout", "subscriptions", "refunds", "payment webhooks", or "charge customers". Ships a runnable, tested kit (BasePaymentAdapter + an idempotent, refund-safe MockPaymentAdapter) plus a Stripe vendor template and initPayments wiring. Built on the silva-adapter pattern. Pairs with silva-platform and stripe-integration.
---

# silva-payments, swappable payments behind Core.payments

Payments go through `Core.payments`, never the Stripe SDK in app code. Mock for tests and
local dev, Stripe (or any processor) in production, switched by `PAYMENTS_PROVIDER`.

## The two invariants the kit enforces

1. **Idempotency.** `createCheckout` and `refund` take an `idempotencyKey`; the same key
   returns the same result and never charges twice. The mock proves it; the Stripe template
   threads the key into Stripe's own `idempotencyKey`.
2. **Webhook verification throws.** `verifyWebhook` never returns false. A bad signature is a
   thrown error the service maps to 401, never a silently-accepted event.

Plus: refunds cannot exceed the original charge (the mock enforces it).

## What you get

```
payments-kit/                      runnable + tested (4/4)
  src/BasePaymentAdapter.ts        createCheckout / refund / verifyWebhook / parseWebhook (+ optional createCustomer)
  src/MockPaymentAdapter.ts        idempotent, refund-safe, in-memory
  src/types.ts, src/errors.ts      Money (minor units), CheckoutSession, Refund, PaymentError
  test/payments.test.ts            idempotency, over-refund guard, unknown charge, webhook verify
templates/
  StripePaymentAdapter.ts          BasePaymentAdapter on Stripe (idempotency + webhook verify)
```

## How to drive it

1. Copy `payments-kit/src` into `@yourorg/payments`. Verify: `cd payments-kit && npx tsx --test test/*.test.ts` (4/4).
2. Add `StripePaymentAdapter` from `templates/` (lazy-import `stripe`).
3. Wire `initPayments`: resolve `PAYMENTS_PROVIDER`, wrap with `@yourorg/adapter-kit`
   (instrumentation + breaker), register `Core.payments`.
4. Inbound webhook route: `verifyWebhook` (throws to 401) then idempotency-check the event id
   against a `payment_webhook_log` table before processing. Money amounts stay in MINOR units
   everywhere, in your platform base currency.

Pairs with **silva-platform**, **silva-adapter**, and the existing `stripe-integration` /
`stripe-best-practices` skills for the deeper Stripe specifics.
