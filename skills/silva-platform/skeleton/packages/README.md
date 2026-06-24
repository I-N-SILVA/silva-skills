# packages/

In a real platform, the runnable `platform-kit` (from this skill's `../platform-kit/`)
splits into separate workspace packages so each has its own build, tests, and version:

```
packages/
├── types/    ← every TS type, Zod schema, error CODE string, DTO. Zero deps. Source of truth.
├── errors/   ← BaseError hierarchy (platform-kit/src/errors.ts)
├── config/   ← env helpers (platform-kit/src/config.ts)
├── logger/   ← structured logger + redaction (platform-kit/src/logger.ts)
├── core/     ← THE SDK: ServiceRegistry + Core facade + BaseDomainService
│              (platform-kit/src/{ServiceRegistry,Core,BaseDomainService}.ts)
│              entry points: @yourorg/core, /frontend, /backend, /nestjs
├── ui/       ← presentational components only (props in, no data fetching)
└── devtools/ ← shared tsconfig.base.json, eslint, vitest configs
```

Provider packages (added by the **service-adapter** + **headless-cms** skills) sit alongside:

```
packages/
├── cms/          ← BaseCmsAdapter + Strapi/Sanity/mock adapters (accessed via Core.cms)
├── storage/      ← BaseStorageAdapter + R2/Supabase (Core.storage)
├── payments/     ← BasePaymentAdapter + Stripe (Core.payments)
└── notifications/← BaseAdapter + SendGrid/Twilio (Core.notifications)
```

**Golden rule:** apps NEVER import a provider package directly, always `Core.cms`,
`Core.storage`, etc. Provider packages are internal to `core`.

## Splitting platform-kit into packages

1. `mkdir packages/{types,errors,config,logger,core}` each with a `package.json`
   (`"name": "@yourorg/errors"`, etc.) extending `../../tsconfig.base.json`.
2. Move `errors.ts → packages/errors/src/index.ts`, etc.
3. `core` depends on `errors`, `config`, `logger`, `types` via `workspace:*`.
4. Replace relative imports (`./errors.js`) with package imports (`@yourorg/errors`).
5. Add each `@yourorg/*#build` to the dependent's `dependsOn` in `turbo.json` if you use
   explicit task deps (otherwise `^build` covers it).
