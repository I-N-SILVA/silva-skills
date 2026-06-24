---
name: service-adapter
description: Integrate any external/third-party service (CMS, payments, email/SMS, storage, search, analytics, feature flags, AI providers) behind a swappable adapter + facade so changing vendors is a one-env-var change, tests run with the vendor offline, and no app code imports the vendor SDK. Use when the user says "integrate X", "add a payments/email/storage/search provider", "make this vendor swappable", "wrap this API", "abstract the vendor", "build an adapter for Y", or is wiring a third-party API into an app. Ships a runnable zero-dep TypeScript kit (instrumentation proxy, circuit breaker, response versioning, webhook signature verification, facade resolver) plus a worked example. Pairs with the headless-cms skill (which applies this pattern to Strapi/Sanity/Contentful).
---

# Service Adapter, swappable third-party integrations

This skill scaffolds the **adapter + facade + resilience** pattern for integrating any
external service. It's the generalized, reusable form of how a production monorepo
(`@plyaz/cms`) hides Strapi/Sanity/Contentful behind one `Core.cms` facade.

Bundled in `adapter-kit/` is **runnable, typechecked, tested** code (5/5 tests pass) you
copy into the target project, not pseudocode.

## When to use this

Any time you're connecting to something you don't own and might want to swap, mock, or
instrument: CMS, Stripe/payment processor, SendGrid/Twilio, S3/R2/Supabase storage,
Algolia/Meilisearch, analytics, feature flags, an LLM provider, etc.

Litmus test for a clean integration, all three must be **yes/yes/no**:
1. Can I swap the vendor by changing one env var? *(yes)*
2. Can I run the whole test suite with the vendor offline? *(yes)*
3. Does any app file import the vendor SDK directly? *(no)*

## The 10-step recipe

1. **Domain contract** → write `Base<X>Adapter` (abstract, *domain-shaped* methods +
   a `capabilities` flag object). Methods read like your domain, not the vendor's API.
2. **Types up front** → entities, DTOs, Zod schemas, error codes in ONE types module/package.
3. **Per-vendor adapters** → split each into `client.ts` (HTTP/SDK), `mappers/<entity>/v1.ts`
   (pure vendor→domain transforms), `webhook.ts` (parse + idempotent id), `index.ts` (orchestrator).
4. **Mock adapter** → ships in the package; every test uses it. `X_PROVIDER=mock`.
5. **Instrumentation** → `createInstrumentedAdapter(adapter, hooks)` for one observability point.
6. **Resilience** → `createCircuitBreaker({ provider })` around transport calls; pair with HTTP retry.
7. **Facade + resolver** → `createServiceFacade<Port>('x')`; pick the vendor from `X_PROVIDER` env
   at boot, lazy-`import()` only that vendor's SDK.
8. **Shared utils** → webhook signature (provided), query-param builders, a vendor HTTP-client factory.
9. **Versioned responses** → `resolveVersion` + `selectMapper` so a v2 is append-only, no call-site churn.
10. **Thin app surface** → hooks (frontend) / modules (backend) call the facade; never the vendor.

## How to drive this skill

1. **Read `adapter-kit/README.md`** for the kit's surface, then **`adapter-kit/examples/weather-integration.ts`**
   for the whole pattern applied end-to-end (contract → 2 vendors → mock → facade → boot → call site).
2. **Copy `adapter-kit/src/` into the target project** (or publish it as a package). It's
   zero-dep and framework-agnostic. If the project already has a `BaseError` hierarchy,
   replace `src/errors.ts` and re-point imports.
3. **Write the `Base<X>Adapter`** for the user's domain by analogy to `BaseWeatherAdapter`
   in the example. Put the entity types in the project's types package.
4. **Implement the first real adapter** (the vendor the user named). Split client / mappers /
   webhook as in step 3 of the recipe.
5. **Add the mock adapter** in the same package.
6. **Wire `initX()`**, resolve from env, wrap in breaker + instrumentation, `setResolver`.
7. **Verify the litmus test** and run the kit's tests (`npx tsx --test test/kit.test.ts`).

## Files in this skill

```
service-adapter/
├── SKILL.md                       ← you are here
└── adapter-kit/                   ← copy this into the target project
    ├── README.md                  ← kit surface + design rules
    ├── package.json, tsconfig.json
    ├── src/
    │   ├── index.ts               ← barrel export
    │   ├── errors.ts              ← AdapterError + codes (swap for your BaseError)
    │   ├── notImplemented.ts      ← throwing default for optional methods
    │   ├── instrumentedAdapter.ts ← observability proxy ($has/$actions)
    │   ├── circuitBreaker.ts      ← closed→open→half-open
    │   ├── version.ts             ← resolveVersion + selectMapper
    │   ├── webhookSignature.ts    ← HMAC + Bearer (throw, never silent-false)
    │   └── facade.ts              ← createServiceFacade resolver
    ├── examples/weather-integration.ts
    └── test/kit.test.ts           ← 5 tests, all green
```

## Non-negotiables (copy these habits)

- Webhook verifiers **throw**, never return false.
- Optional adapter methods throw `adapterNotImplemented(this.name, 'method')`.
- Lazy-import vendor SDKs per adapter subpath (unused vendors stay out of the bundle).
- One source of truth for types.
- Idempotency wherever money moves or webhooks land (unique index + a `*_webhook_log` table).
- Mock adapter lives in the package, not the test folder.
