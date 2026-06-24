# @yourorg/adapter-kit

Vendor-agnostic building blocks for **swappable service integrations**. Extracted and
generalized from a production monorepo's CMS layer (`@plyaz/cms`). Zero runtime
dependencies (Node `crypto` only).

> **The promise:** integrate any external service so that swapping vendors is a one-env-var
> change, your whole test suite runs with the vendor offline, and no app file ever imports
> the vendor SDK directly.

## The pattern

```
App  ──►  Facade (Core.x)  ──►  Instrumented proxy  ──►  Circuit breaker  ──►  Vendor adapter  ──►  External API
                                  (observability)         (resilience)         (BaseXAdapter)
```

1. **`Base<X>Adapter`**, an abstract, *domain-shaped* contract (you write this per domain).
2. **Per-vendor adapters**, implement the contract; client + versioned mappers + webhook.
3. **`MockAdapter`**, ships with your package; tests never need a live vendor.
4. **`createInstrumentedAdapter`**, Proxy firing `onRequest/onResponse/onError` + `$has/$actions`.
5. **`createCircuitBreaker`**, closed→open→half-open; fails fast on a dead upstream.
6. **`resolveVersion` + `selectMapper`**, evolve response contracts (v1→v2) with zero call-site churn.
7. **`verifyHmacSignature` / `verifyBearerSecret`**, webhook auth that *throws* (never silent-false).
8. **`createServiceFacade`**, the resolver-backed object apps touch; vendor picked at boot.

## What's in the box

| Export | Purpose |
|---|---|
| `createInstrumentedAdapter(adapter, hooks)` | One observability hook point for every method |
| `createCircuitBreaker(opts)` | Fail-fast resilience around transport calls |
| `resolveVersion(input)` / `selectMapper(reg, v, name)` | Per-call response versioning |
| `verifyHmacSignature(input)` / `verifyBearerSecret(input)` / `pickHeader(h, name)` | Webhook signature verification |
| `createServiceFacade<Port>(name)` | Facade + `setResolver` + `isConfigured` |
| `adapterNotImplemented(provider, method)` | Throwing default for optional adapter methods |
| `AdapterError` / `ADAPTER_ERROR_CODES` | Typed errors (swap for your BaseError if you have one) |

## Quick start

```bash
# copy the src/ into your project (or publish as a package), then:
npm i -D typescript tsx
npx tsx --test test/kit.test.ts   # 5/5 pass
```

See `examples/weather-integration.ts` for the full pattern applied end-to-end (contract →
two vendor adapters → mock → facade → boot wiring → call site).

## Design rules baked in (learned the hard way)

- **Webhook verifiers throw, never return `false`**, a silent false loses audit context
  and lets bad signatures leak past a truthiness check.
- **Optional methods throw `adapterNotImplemented`** so a new vendor can ship reads before
  writes without failing to compile.
- **Lazy-import vendor SDKs** in each adapter's module so unused vendors stay out of the bundle.
- **Pair the breaker with retry** in your HTTP client, breaker for fail-fast, retry for tail latency.
- **Types live in one place.** Define entity/DTO/error types once; never inline per package.

## Adapting to your stack

- Already have a `BaseError`? Replace `src/errors.ts` and re-point imports.
- Use NestJS? Register the facade resolver in a `CoreModule.forRoot()`; expose adapter
  methods through thin controllers.
- Use Next.js? Call `initX()` once server-side; consume through hooks that call the facade.
