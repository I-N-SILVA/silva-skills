---
name: silva-platform
description: Scaffold the foundation of a new project as a thin-app + core-SDK monorepo, where all business logic lives in one @yourorg/core SDK and apps (Next.js/NestJS) are thin orchestration layers that resolve domain services by key and render UI. Use when the user says "start a new project/platform", "set up a monorepo", "scaffold the architecture", "create the base/foundation", "I'm starting from scratch", "bootstrap a new app the right way", or wants the Plyaz-style SDK-centric structure. Ships a runnable, tested core kit (BaseError hierarchy, env config, structured logger, ServiceRegistry, BaseDomainService with lifecycle hooks, Core facade) plus a pnpm+turbo monorepo skeleton with thin Next.js + NestJS app stubs. Pairs with silva-adapter (add swappable vendors behind Core.*) and silva-cms (a CMS behind Core.cms).
---

# Create Platform, thin-app + core-SDK foundation

Scaffold a new project the way the Plyaz monorepo is built: **one SDK package holds all
logic; apps stay thin; everything resolves through a `Core.*` facade + a ServiceRegistry.**
This is the base layer the `silva-adapter` and `silva-cms` skills plug into.

Ships **runnable, tested code** in `platform-kit/` (8/8 tests pass) plus a monorepo
`skeleton/` and the architectural rulebook in `ARCHITECTURE.md`.

## When to use this

- Starting a new project/product from scratch and you want clean separation from day one.
- You keep re-deriving "where does logic go?", this fixes it structurally.
- You'll later add CMS/payments/storage/email and want them swappable (use the sibling skills).

## What you get

```
silva-platform/
├── SKILL.md                       ← you are here
├── ARCHITECTURE.md                ← the layers + hard rules + import map (READ THIS)
├── platform-kit/                  ← RUNNABLE + TESTED. Copy into the project.
│   ├── src/
│   │   ├── errors.ts              ← BaseError hierarchy (code, userMessage, correlationId, serialize)
│   │   ├── config.ts              ← getEnv/requireEnv/getBoolEnv/getNumEnv/hasEnv
│   │   ├── logger.ts              ← PackageLogger + PII redaction (structured JSON)
│   │   ├── ServiceRegistry.ts     ← register/get/getAsync by key (sync + lazy async)
│   │   ├── BaseDomainService.ts   ← CRUD + lifecycle hooks + InMemoryRepository
│   │   ├── Core.ts                ← the facade: initialize(), Core.cache, Core.get()
│   │   └── index.ts
│   ├── examples/user-domain.ts    ← a full feature in ~60 lines
│   └── test/platform.test.ts      ← 8 tests, all green
├── cli/                           ← forge: zero-dep domain generator (the `pnpm generate` analog)
│   ├── forge.mjs                  ← `forge feature <name>` scaffolds type+service+validator+test
│   ├── templates/*.tmpl           ← editable scaffolds with {{Name}}/{{names}}/{{CONST}} tokens
│   └── test/cli.test.mjs          ← 7 tests, all green
└── skeleton/                      ← monorepo wiring (templates)
    ├── package.json, pnpm-workspace.yaml, turbo.json, tsconfig.base.json
    ├── packages/README.md         ← how platform-kit splits into types/errors/config/logger/core
    └── apps/{web,api}/            ← thin Next.js + NestJS stubs (the correct minimal shape)
```

## The generator (forge)

After the foundation is down, new features scaffold themselves. `forge` keeps every feature
identical in shape, the same reason Plyaz mandates `pnpm generate` over hand-rolling.

```bash
node cli/forge.mjs feature campaign            # full stack: type + service + validator + NestJS controller + module + frontend hook + test
node cli/forge.mjs feature order --backend-only     # skip the frontend hook
node cli/forge.mjs feature banner --frontend-only   # skip the NestJS layer
node cli/forge.mjs feature payment --with-adapter   # also a Base<Name>Adapter (silva-adapter pattern)
node cli/forge.mjs feature campaign --dry      # preview, write nothing
node cli/forge.mjs undo                        # roll back the last generation
```

It normalizes any casing, prints the three-layer wiring (`Core.initialize({ services })`
snippet, the `@Module({ imports })` line with the `/api/v1/<key>` route, the `use<Names>()`
call site),
and refuses to emit a file with an unreplaced placeholder. Templates in `cli/templates/` are
editable so the generated code matches the project's conventions. Wire it as
`"generate": "node cli/forge.mjs"` in the root `package.json` to get `pnpm generate feature <name>`.

## How to drive this skill

1. **Read `ARCHITECTURE.md`**, the layers and the seven hard rules. This is the contract.
2. **Verify the kit** (optional sanity check): `cd platform-kit && npx tsx --test test/platform.test.ts` → 8/8.
3. **Lay down the monorepo** from `skeleton/` (root `package.json`, `pnpm-workspace.yaml`,
   `turbo.json`, `tsconfig.base.json`). Rename `@yourorg` to the project's scope.
4. **Drop in the foundation.** Either copy `platform-kit/` as a single `@yourorg/core`
   package to start fast, or split it into `types/errors/config/logger/core` packages per
   `skeleton/packages/README.md` when the project grows.
5. **Add the thin apps** from `skeleton/apps/{web,api}` and install Next/Nest.
6. **Build the first domain** by copying `examples/user-domain.ts`: type in `@yourorg/types`,
   service extends `BaseDomainService`, register in `Core.initialize`, resolve via `Core.get`.
7. **Add external services** when needed via the `silva-adapter` skill; a CMS via `silva-cms`.

## The non-negotiables (from ARCHITECTURE.md)

1. Types only in `@yourorg/types`. 2. Apps never import provider packages, only `Core.*`.
3. No business logic in app controllers/pages. 4. No backend data in component `useState`.
5. No raw `console.*` (use `PackageLogger`). 6. No raw `process.env` (use `@yourorg/config`).
7. Base classes are foundations, extend via hooks, don't fork.

## Composes with

- **silva-adapter**, add any swappable external vendor behind `Core.*`.
- **silva-cms**, a Strapi/Sanity CMS behind `Core.cms` (itself built on silva-adapter).
