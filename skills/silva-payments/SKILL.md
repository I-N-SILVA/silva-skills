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

## Gotchas

1. **Test-mode and live-mode keys look identical at a glance.** Copying a webhook secret from the
   wrong dashboard tab produces a signature that never matches, and the error says nothing useful.
   This is the single most common Stripe integration failure. `silva-debug` has it as a worked
   example for a reason.
2. **Webhook events arrive out of order, and more than once.** `payment_intent.succeeded` can land
   before the checkout session completes. Make every handler idempotent on the event id and
   tolerant of order, never a state machine that assumes a sequence.
3. **Never trust an amount from the client.** Recompute the total server-side from your own price
   records. A checkout that accepts a posted price is a discount generator.
4. **Minor units, always, and never mix currencies in one number.** `10.50` in floating point is
   how you end up a penny out on reconciliation. `Money` in the kit is minor units plus a currency
   for exactly this reason.
5. **An idempotency key reused with a DIFFERENT payload is an error, not a replay.** Stripe
   returns the original result and the mock enforces the same. Key on the operation, not the
   minute.
6. **A refund on a disputed charge fails.** Disputes take the money already. Handle the failure
   path rather than assuming refunds always succeed.
7. **SCA and 3DS make payment asynchronous in Europe.** `createCheckout` returning successfully
   does not mean money moved. Fulfilment belongs in the webhook, never in the redirect handler.

## The ladder

1. `MockPaymentAdapter` for tests: idempotent, refund-safe, no network.
2. Stripe Checkout (the template) for almost everything. Hosted, SCA-compliant, least liability.
3. Stripe Elements when the hosted page genuinely cannot carry the brand. More PCI surface, more
   work, only when it is worth it.
4. Stripe Billing for subscriptions rather than hand-rolling renewals. Proration and dunning are
   much harder than they look.
5. A second processor behind `Core.payments` only when there is a real reason (region, rate).
   The adapter makes it possible; it does not make it free.

## Done looks like

- `cd payments-kit && npx tsx --test test/*.test.ts` green (4/4).
- Fulfilment happens in the webhook handler, not the success redirect.
- Every webhook handler idempotent on event id, with a `payment_webhook_log` guarding replays.
- `verifyWebhook` throwing to a 401, and the result actually checked.
- Amounts recomputed server-side. Confirmed by reading the checkout handler, not assumed.
- `silva-cso` run over the payment paths before shipping.
