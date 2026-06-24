# Platform Architecture, the rules that keep it thin

The one idea: **all business logic lives in one SDK (`@yourorg/core`); apps are thin
orchestration layers; every external service is reached through a swappable adapter behind a
`Core.*` facade.** Everything below enforces that.

## Layers

```
Apps (Next.js / NestJS)        ← thin. hooks + modules + UI. NO logic, NO vendor imports.
  │   web: hooks from @yourorg/core/frontend → @yourorg/ui components
  │   api: modules from @yourorg/core/backend + CoreModule.forRoot()
  ▼
@yourorg/core (the SDK)        ← ALL logic
  │   ├─ Core facade (Core.db / Core.cache / Core.storage / Core.cms / ...)
  │   ├─ Domain services (extend BaseDomainService)
  │   ├─ ServiceRegistry (resolve by key, no compile-time coupling)
  │   └─ base classes, validators, mappers, repositories
  ▼
Provider packages (adapters)   ← @yourorg/cms, /storage, /payments, /notifications
  ▼
External vendors               ← Strapi, Stripe, Supabase, SendGrid, ...
```

## What goes where

| Inside `@yourorg/core` | Inside apps |
|---|---|
| Domain services (business logic) | Import hooks / modules from core |
| Validators, mappers, repositories | Render UI |
| State management, caching, events | Configuration only |
| Controllers + NestJS modules | Health/root endpoints only |
| API calls (via fetchers) |, |

## Import map (core entry points)

| Import | Use |
|---|---|
| `@yourorg/core` | Universal (ServiceRegistry, Core) |
| `@yourorg/core/frontend` | React apps (Provider, hooks) |
| `@yourorg/core/backend` | NestJS domain modules |
| `@yourorg/core/nestjs` | `CoreModule.forRoot()` |

## Hard rules (lint/review-enforced)

1. **Types live ONLY in `@yourorg/types`**, every schema/DTO/enum/error code. Never inline.
2. **Apps never import a provider package** (`@yourorg/cms`, `/storage`, …), only `Core.*`.
3. **No business logic in app controllers/pages.** Validation + rules in core.
4. **No backend data in component `useState`.** It goes to the store; hooks expose it.
5. **No raw `console.*`.** Use `PackageLogger`.
6. **No raw `process.env.X`.** Use `@yourorg/config` helpers.
7. **Base classes are foundations**, extend via lifecycle hooks/composition, don't fork.

## Adding a domain feature (the flow a generator automates)

1. Define the type in `@yourorg/types`.
2. `class XService extends BaseDomainService<X>`, put rules in `beforeCreate`/`afterPatch`/etc.
3. Back it with a repository (Postgres/Drizzle/Prisma; `InMemoryRepository` for tests).
4. Register it: `Core.initialize({ services: [{ key: 'x', factory: () => new XService() }] })`.
5. Backend: wrap in a thin NestJS module/controller in `core/backend`.
6. Frontend: expose a hook in `core/frontend`; the app renders a `@yourorg/ui` component.
7. Resolve everywhere via `Core.get('x')`, never `new XService()` in app code.

See `platform-kit/examples/user-domain.ts` for the whole thing in ~60 lines.

## How the three skills compose

- **create-platform** (this) → the foundation: thin apps + core SDK + ServiceRegistry.
- **service-adapter** → add any swappable external vendor behind `Core.*`.
- **headless-cms** → a concrete service-adapter application: Strapi/Sanity behind `Core.cms`.
